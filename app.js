import { renderMarkdownFragment } from "./src/markdown.js";
import {
  normalizeDashboardPath,
  normalizeViewPath,
  selectMarkdownCard,
  selectView,
} from "./src/config.js";

const STORAGE_KEYS = {
  settings: "ha-fully-screensaver.settings.v1",
  token: "ha-fully-screensaver.access-token.v1",
};

const DEFAULT_SETTINGS = {
  dashboardPath: "",
  viewPath: "",
  cardIndex: 0,
  shiftInterval: 60,
  shiftDistance: 3,
};

const CONFIG_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 20 * 1000;
const MAX_RECONNECT_DELAY_MS = 30 * 1000;

const elements = {
  stage: document.querySelector("#stage"),
  loading: document.querySelector("#loading"),
  loadingMessage: document.querySelector("#loading-message"),
  content: document.querySelector("#markdown-content"),
  errorPanel: document.querySelector("#error-panel"),
  errorMessage: document.querySelector("#error-message"),
  errorSettings: document.querySelector("#error-settings"),
  status: document.querySelector("#status"),
  settingsToggle: document.querySelector("#settings-toggle"),
  settingsDialog: document.querySelector("#settings-dialog"),
  settingsForm: document.querySelector("#settings-form"),
  closeSettings: document.querySelector("#close-settings"),
  forgetToken: document.querySelector("#forget-token"),
  settingsError: document.querySelector("#settings-error"),
  dashboardPath: document.querySelector("#dashboard-path"),
  viewPath: document.querySelector("#view-path"),
  cardIndex: document.querySelector("#card-index"),
  accessToken: document.querySelector("#access-token"),
  shiftInterval: document.querySelector("#shift-interval"),
  shiftDistance: document.querySelector("#shift-distance"),
};

let settings = loadSettings();
let accessToken = localStorage.getItem(STORAGE_KEYS.token) || "";
let activeClient = null;
let templateSubscriptionId = null;
let activeCardFingerprint = null;
let configurationRefreshTimer = null;
let reconnectTimer = null;
let reconnectDelay = 1000;
let connectionGeneration = 0;
let currentUserName = "";
let hasRenderedContent = false;
let reconnectRequested = false;
let pixelShiftTimer = null;
let controlsTimer = null;

function loadSettings() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) || "{}");
    const params = new URLSearchParams(location.search);
    const queryDefaults = {
      dashboardPath: params.get("dashboard") ?? "",
      viewPath: params.get("view") ?? "",
      cardIndex: params.has("card") ? Number(params.get("card")) : 0,
    };
    return normalizeSettings({ ...DEFAULT_SETTINGS, ...queryDefaults, ...stored });
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function normalizeSettings(value) {
  const cardIndex = Number(value.cardIndex);
  const shiftInterval = Number(value.shiftInterval);
  const shiftDistance = Number(value.shiftDistance);
  return {
    dashboardPath: normalizeDashboardPath(value.dashboardPath),
    viewPath: normalizeViewPath(value.viewPath),
    cardIndex: Number.isInteger(cardIndex) && cardIndex >= 0 ? cardIndex : 0,
    shiftInterval:
      Number.isFinite(shiftInterval) && shiftInterval >= 10
        ? Math.min(shiftInterval, 3600)
        : DEFAULT_SETTINGS.shiftInterval,
    shiftDistance:
      Number.isInteger(shiftDistance) && shiftDistance >= 1
        ? Math.min(shiftDistance, 10)
        : DEFAULT_SETTINGS.shiftDistance,
  };
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

function setStatus(message, state = "neutral") {
  elements.status.textContent = message;
  elements.status.dataset.state = state;
}

function setLoading(message) {
  elements.loadingMessage.textContent = message;
  elements.loading.hidden = false;
}

function hideLoading() {
  elements.loading.hidden = true;
}

function showError(message, { showPanel = !hasRenderedContent } = {}) {
  elements.errorMessage.textContent = message;
  elements.errorPanel.hidden = !showPanel;
  setStatus("Erreur", "error");
  if (!hasRenderedContent) {
    hideLoading();
  }
}

function clearError() {
  elements.errorPanel.hidden = true;
}

function openSettings() {
  elements.settingsError.hidden = true;
  elements.dashboardPath.value = settings.dashboardPath;
  elements.viewPath.value = settings.viewPath;
  elements.cardIndex.value = String(settings.cardIndex);
  elements.shiftInterval.value = String(settings.shiftInterval);
  elements.shiftDistance.value = String(settings.shiftDistance);
  elements.accessToken.value = "";
  elements.accessToken.placeholder = accessToken
    ? "Token déjà enregistré — laisser vide pour le conserver"
    : "Colle ici le token de l’utilisateur dédié";
  if (!elements.settingsDialog.open) {
    elements.settingsDialog.showModal();
  }
}

function closeSettings() {
  if (elements.settingsDialog.open) {
    elements.settingsDialog.close();
  }
  scheduleControlsHide();
}

function scheduleControlsHide() {
  if (controlsTimer !== null) {
    window.clearTimeout(controlsTimer);
    controlsTimer = null;
  }
  if (elements.settingsDialog.open) {
    return;
  }
  controlsTimer = window.setTimeout(() => {
    document.body.classList.add("controls-hidden");
    controlsTimer = null;
  }, 8000);
}

function revealControls() {
  document.body.classList.remove("controls-hidden");
  scheduleControlsHide();
}

function displayMarkdown(markdown, card) {
  const fragment = renderMarkdownFragment(markdown, document);
  if (card?.title && !card.text_only) {
    const title = document.createElement("h2");
    title.className = "markdown-card-title";
    title.textContent = card.title;
    fragment.prepend(title);
  }
  elements.content.replaceChildren(fragment);
  elements.content.hidden = false;
  elements.loading.hidden = true;
  elements.errorPanel.hidden = true;
  hasRenderedContent = true;
}

class HomeAssistantWebSocket {
  constructor(token) {
    this.token = token;
    this.socket = null;
    this.nextId = 1;
    this.pending = new Map();
    this.subscriptions = new Map();
    this.onClose = null;
    this.authenticated = false;
  }

  open() {
    return new Promise((resolve, reject) => {
      const scheme = location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${scheme}//${location.host}/api/websocket`;
      let settled = false;
      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error("Délai dépassé pendant la connexion WebSocket à Home Assistant."));
          this.socket?.close();
        }
      }, REQUEST_TIMEOUT_MS);

      try {
        this.socket = new WebSocket(url);
      } catch (error) {
        window.clearTimeout(timeout);
        reject(error);
        return;
      }

      this.socket.addEventListener("message", (messageEvent) => {
        let message;
        try {
          message = JSON.parse(messageEvent.data);
        } catch {
          return;
        }

        if (message.type === "auth_required") {
          this.socket.send(JSON.stringify({ type: "auth", access_token: this.token }));
          return;
        }

        if (message.type === "auth_ok") {
          this.authenticated = true;
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            resolve(this);
          }
          return;
        }

        if (message.type === "auth_invalid") {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            reject(new Error("Home Assistant a refusé le token. Vérifie qu’il n’a pas été révoqué et qu’il est complet."));
          }
          this.socket.close(1008, "Authentication failed");
          return;
        }

        this.handleCommandMessage(message);
      });

      this.socket.addEventListener("error", () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          reject(new Error("Impossible d’établir la connexion WebSocket. Vérifie l’URL, le NAT et le support WebSocket du proxy."));
        }
      });

      this.socket.addEventListener("close", (event) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          reject(new Error(`Connexion WebSocket fermée avant authentification (code ${event.code}).`));
        }
        this.rejectPending(new Error("La connexion Home Assistant a été interrompue."));
        this.subscriptions.clear();
        this.authenticated = false;
        this.onClose?.(event);
      });
    });
  }

  handleCommandMessage(message) {
    const id = message.id;
    if (!Number.isInteger(id)) {
      return;
    }

    if (message.type === "event") {
      this.subscriptions.get(id)?.(message.event ?? {});
      return;
    }

    if (message.type === "result") {
      const pending = this.pending.get(id);
      if (pending) {
        window.clearTimeout(pending.timeout);
        this.pending.delete(id);
        if (message.success === false) {
          pending.reject(new Error(message.error?.message || message.error?.code || "Commande Home Assistant refusée."));
        } else {
          pending.resolve(message.result);
        }
        return;
      }

      // A render_template subscription acknowledges with a result message,
      // then streams its initial render and subsequent updates as events.
      if (message.success === false) {
        this.subscriptions.get(id)?.({ error: message.error?.message || "Souscription de template refusée." });
      }
      return;
    }

    if (message.type === "error") {
      const pending = this.pending.get(id);
      const error = new Error(message.message || message.error?.message || "Erreur WebSocket Home Assistant.");
      if (pending) {
        window.clearTimeout(pending.timeout);
        this.pending.delete(id);
        pending.reject(error);
      } else {
        this.subscriptions.get(id)?.({ error: error.message });
      }
    }
  }

  send(message) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || !this.authenticated) {
      throw new Error("La connexion Home Assistant n’est pas disponible.");
    }
    this.socket.send(JSON.stringify(message));
  }

  request(type, payload = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`La commande Home Assistant « ${type} » n’a pas répondu à temps.`));
      }, REQUEST_TIMEOUT_MS);

      this.pending.set(id, { resolve, reject, timeout });
      try {
        this.send({ id, type, ...payload });
      } catch (error) {
        window.clearTimeout(timeout);
        this.pending.delete(id);
        reject(error);
      }
    });
  }

  subscribe(type, payload, callback) {
    const id = this.nextId++;
    this.subscriptions.set(id, callback);
    try {
      this.send({ id, type, ...payload });
    } catch (error) {
      this.subscriptions.delete(id);
      throw error;
    }
    return id;
  }

  async unsubscribe(subscriptionId) {
    this.subscriptions.delete(subscriptionId);
    if (this.authenticated && this.socket?.readyState === WebSocket.OPEN) {
      await this.request("unsubscribe_events", { subscription: subscriptionId });
    }
  }

  rejectPending(error) {
    for (const [id, pending] of this.pending.entries()) {
      window.clearTimeout(pending.timeout);
      pending.reject(error);
      this.pending.delete(id);
    }
  }

  close() {
    this.socket?.close(1000, "Page reconfiguration");
  }
}

async function getDashboardConfig(client) {
  const payload = { force: true };
  if (settings.dashboardPath) {
    payload.url_path = settings.dashboardPath;
  }
  return client.request("lovelace/config", payload);
}

function findSelectedCard(dashboardConfig) {
  const view = selectView(dashboardConfig, settings.viewPath);
  const selection = selectMarkdownCard(view, settings.cardIndex);
  return {
    view,
    card: selection.card,
    markdownCardCount: selection.count,
  };
}

async function updateTemplateSubscription(client, card, userName) {
  const fingerprint = JSON.stringify({ card, userName });
  if (fingerprint === activeCardFingerprint && templateSubscriptionId !== null) {
    return;
  }

  if (templateSubscriptionId !== null) {
    const previousId = templateSubscriptionId;
    templateSubscriptionId = null;
    await client.unsubscribe(previousId).catch(() => undefined);
  }

  activeCardFingerprint = fingerprint;
  const payload = {
    template: card.content,
    variables: {
      config: card,
      user: userName,
    },
    strict: true,
    report_errors: true,
  };

  if (card.entity_id !== undefined) {
    payload.entity_ids = card.entity_id;
  }

  templateSubscriptionId = client.subscribe("render_template", payload, (event) => {
    if (event.error) {
      showError(`Erreur de template Home Assistant : ${event.error}`, {
        showPanel: !hasRenderedContent,
      });
      return;
    }

    if (typeof event.result === "string") {
      try {
        if (card.show_empty === false && event.result.length === 0) {
          elements.content.replaceChildren();
          elements.content.hidden = true;
          elements.loading.hidden = true;
          elements.errorPanel.hidden = true;
          hasRenderedContent = true;
        } else {
          displayMarkdown(event.result, card);
        }
        setStatus("Connecté • mise à jour en direct", "success");
        clearError();
      } catch (error) {
        showError(error.message);
      }
    }
  });
}

async function refreshDashboardConfiguration(client) {
  const dashboardConfig = await getDashboardConfig(client);
  const selected = findSelectedCard(dashboardConfig);
  await updateTemplateSubscription(client, selected.card, currentUserName);
  return selected;
}

function scheduleReconnect(delay = reconnectDelay) {
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
  }
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY_MS);
    connectAndInitialize();
  }, delay);
}

async function connectAndInitialize() {
  if (!accessToken || activeClient) {
    return;
  }

  const generation = ++connectionGeneration;
  reconnectRequested = false;
  setLoading("Connexion à Home Assistant…");
  setStatus("Connexion…", "pending");

  const client = new HomeAssistantWebSocket(accessToken);
  try {
    await client.open();
    if (generation !== connectionGeneration) {
      client.close();
      return;
    }

    activeClient = client;
    reconnectDelay = 1000;
    templateSubscriptionId = null;
    activeCardFingerprint = null;

    client.onClose = () => {
      if (activeClient !== client) {
        return;
      }
      activeClient = null;
      templateSubscriptionId = null;
      activeCardFingerprint = null;
      if (configurationRefreshTimer !== null) {
        window.clearInterval(configurationRefreshTimer);
        configurationRefreshTimer = null;
      }
      setStatus("Reconnexion…", "pending");
      if (!reconnectRequested) {
        reconnectRequested = true;
        scheduleReconnect();
      }
    };

    const user = await client.request("auth/current_user");
    currentUserName = typeof user?.name === "string" ? user.name : "";
    const selected = await refreshDashboardConfiguration(client);

    setStatus("Connecté • mise à jour en direct", "success");
    if (selected.markdownCardCount > 1) {
      // The selected card is still rendered; the status tells the user that
      // the index is meaningful when a view contains multiple Markdown cards.
      setStatus(
        `Connecté • carte ${settings.cardIndex + 1}/${selected.markdownCardCount}`,
        "success"
      );
    }
    closeSettings();

    if (configurationRefreshTimer !== null) {
      window.clearInterval(configurationRefreshTimer);
    }
    configurationRefreshTimer = window.setInterval(async () => {
      if (activeClient !== client || !client.authenticated) {
        return;
      }
      try {
        await refreshDashboardConfiguration(client);
      } catch (error) {
        // Keep the last successfully rendered content visible if the config
        // cannot be refreshed temporarily.
        setStatus(`Contenu conservé • ${error.message}`, "warning");
      }
    }, CONFIG_REFRESH_INTERVAL_MS);
  } catch (error) {
    if (generation !== connectionGeneration) {
      return;
    }
    activeClient = null;
    client.close();
    templateSubscriptionId = null;
    activeCardFingerprint = null;
    showError(error.message);
    openSettings();
    setSettingsError(error.message);
    const requiresManualConfiguration = /refusé le token|révoqué|token|Unknown config specified|does not contain any views|View path|No Markdown card|index .* out of range/i.test(error.message);
    if (!requiresManualConfiguration) {
      scheduleReconnect();
    }
  }
}

function setSettingsError(message) {
  elements.settingsError.textContent = message;
  elements.settingsError.hidden = false;
}

function stopConnection() {
  connectionGeneration += 1;
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (configurationRefreshTimer !== null) {
    window.clearInterval(configurationRefreshTimer);
    configurationRefreshTimer = null;
  }
  const client = activeClient;
  activeClient = null;
  templateSubscriptionId = null;
  activeCardFingerprint = null;
  client?.close();
}

function applyPixelShift() {
  if (pixelShiftTimer !== null) {
    window.clearInterval(pixelShiftTimer);
  }
  let position = 0;
  const distance = settings.shiftDistance;
  const positions = [
    [distance, 0],
    [distance, distance],
    [0, distance],
    [-distance, distance],
    [-distance, 0],
    [-distance, -distance],
    [0, -distance],
    [distance, -distance],
  ];

  const move = () => {
    const [x, y] = positions[position];
    elements.stage.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    position = (position + 1) % positions.length;
  };

  pixelShiftTimer = window.setInterval(move, settings.shiftInterval * 1000);
}

function saveFormSettings(event) {
  event.preventDefault();
  elements.settingsError.hidden = true;

  const nextSettings = normalizeSettings({
    dashboardPath: elements.dashboardPath.value,
    viewPath: elements.viewPath.value,
    cardIndex: elements.cardIndex.value,
    shiftInterval: elements.shiftInterval.value,
    shiftDistance: elements.shiftDistance.value,
  });

  const enteredToken = elements.accessToken.value.trim();
  if (enteredToken) {
    accessToken = enteredToken;
    localStorage.setItem(STORAGE_KEYS.token, accessToken);
  }

  if (!accessToken) {
    setSettingsError("Un token d’accès Home Assistant est nécessaire.");
    return;
  }

  settings = nextSettings;
  saveSettings();
  applyPixelShift();
  elements.accessToken.value = "";
  elements.accessToken.placeholder = "Token déjà enregistré — laisser vide pour le conserver";

  stopConnection();
  elements.content.hidden = true;
  elements.loading.hidden = false;
  elements.errorPanel.hidden = true;
  hasRenderedContent = false;
  connectAndInitialize();
  scheduleControlsHide();
}

function forgetToken() {
  localStorage.removeItem(STORAGE_KEYS.token);
  accessToken = "";
  elements.accessToken.value = "";
  elements.accessToken.placeholder = "Colle ici le token de l’utilisateur dédié";
  stopConnection();
  setStatus("Token effacé", "neutral");
  setLoading("Configure un token Home Assistant pour démarrer.");
}

elements.settingsToggle.addEventListener("click", openSettings);
elements.errorSettings.addEventListener("click", openSettings);
elements.closeSettings.addEventListener("click", closeSettings);
elements.settingsForm.addEventListener("submit", saveFormSettings);
elements.forgetToken.addEventListener("click", forgetToken);

document.addEventListener("pointerdown", revealControls, { passive: true });

elements.settingsDialog.addEventListener("click", (event) => {
  if (event.target === elements.settingsDialog) {
    closeSettings();
  }
});

applyPixelShift();

if (accessToken) {
  connectAndInitialize();
  scheduleControlsHide();
} else {
  setLoading("Configure un token Home Assistant pour démarrer.");
  openSettings();
}
