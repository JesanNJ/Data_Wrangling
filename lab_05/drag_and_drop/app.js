// MindMap Studio - Infinite Canvas Mind Mapping App

const viewport = document.getElementById("viewport");
const world = document.getElementById("canvas-world");
const edgesLayer = document.getElementById("edges-layer");
const nodesLayer = document.getElementById("nodes-layer");
const zoomLabel = document.getElementById("zoom-label");
const statusBar = document.getElementById("status-bar");

const btnAddNode = document.getElementById("btn-add-node");
const btnConnect = document.getElementById("btn-connect");
const btnSidebarConnect = document.getElementById("btn-sidebar-connect");
const btnUndo = document.getElementById("btn-undo");
const btnRedo = document.getElementById("btn-redo");
const btnDelete = document.getElementById("btn-delete");
const btnZoomIn = document.getElementById("btn-zoom-in");
const btnZoomOut = document.getElementById("btn-zoom-out");
const btnZoomReset = document.getElementById("btn-zoom-reset");
const btnExport = document.getElementById("btn-export");

// App State
let state = {
  nodes: [
    { id: "n1", x: 420, y: 260, w: 180, h: 72, text: "Central Idea", color: "#dbeafe" },
    { id: "n2", x: 160, y: 150, w: 160, h: 64, text: "Research", color: "#dcfce7" },
    { id: "n3", x: 690, y: 150, w: 160, h: 64, text: "Design", color: "#fef3c7" },
    { id: "n4", x: 690, y: 370, w: 160, h: 64, text: "Launch", color: "#fce7f3" },
  ],
  edges: [
    { id: "e1", from: "n1", to: "n2" },
    { id: "e2", from: "n1", to: "n3" },
    { id: "e3", from: "n1", to: "n4" },
  ],
};

let view = { x: 0, y: 0, scale: 1 };
let selectedNodeId = null;
let selectedEdgeId = null;
let connectMode = false;
let connectSourceId = null;

// Undo / Redo History
let history = [JSON.stringify(state)];
let historyIndex = 0;

function pushHistory() {
  const snapshot = JSON.stringify(state);
  if (history[historyIndex] === snapshot) return;
  history = history.slice(0, historyIndex + 1);
  history.push(snapshot);
  historyIndex++;
  updateToolbarButtons();
}

function undo() {
  if (historyIndex <= 0) return;
  historyIndex--;
  state = JSON.parse(history[historyIndex]);
  selectedNodeId = null;
  selectedEdgeId = null;
  render();
}

function redo() {
  if (historyIndex >= history.length - 1) return;
  historyIndex++;
  state = JSON.parse(history[historyIndex]);
  selectedNodeId = null;
  selectedEdgeId = null;
  render();
}

function updateToolbarButtons() {
  btnUndo.disabled = historyIndex <= 0;
  btnRedo.disabled = historyIndex >= history.length - 1;
  btnDelete.disabled = !selectedNodeId && !selectedEdgeId;
  btnConnect.classList.toggle("btn-active", connectMode);
  if (btnSidebarConnect) btnSidebarConnect.classList.toggle("btn-active", connectMode);
  viewport.classList.toggle("connecting", connectMode);
}

// Transform & Grid
function applyTransform() {
  world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
  const gridSize = 24 * view.scale;
  viewport.style.backgroundSize = `${gridSize}px ${gridSize}px`;
  viewport.style.backgroundPosition = `${view.x}px ${view.y}px`;
  zoomLabel.textContent = `${Math.round(view.scale * 100)}%`;
}

function screenToWorld(clientX, clientY) {
  const rect = viewport.getBoundingClientRect();
  return {
    x: (clientX - rect.left - view.x) / view.scale,
    y: (clientY - rect.top - view.y) / view.scale,
  };
}

// Render Nodes & Edges
function render() {
  renderNodes();
  renderEdges();
  updateToolbarButtons();
}

function renderNodes() {
  nodesLayer.innerHTML = "";
  for (const node of state.nodes) {
    const el = document.createElement("div");
    el.className = `node shape-${node.shape || "rounded"}`;
    if (node.id === selectedNodeId) el.classList.add("selected");
    if (node.id === connectSourceId) el.classList.add("connect-source");
    el.style.left = `${node.x}px`;
    el.style.top = `${node.y}px`;
    el.style.width = `${node.w}px`;
    el.style.height = `${node.h}px`;
    el.style.backgroundColor = node.color || "#ffffff";
    el.dataset.id = node.id;

    const textEl = document.createElement("div");
    textEl.className = "node-text";
    textEl.textContent = node.text;
    el.appendChild(textEl);

    const resizeEl = document.createElement("div");
    resizeEl.className = "resize-handle";
    el.appendChild(resizeEl);

    // Node Interactions
    el.addEventListener("mousedown", (e) => onNodeMouseDown(e, node, el, resizeEl));
    el.addEventListener("dblclick", (e) => {
      e.stopPropagation();
      enableInlineEdit(node, textEl);
    });

    nodesLayer.appendChild(el);
  }
}

function renderEdges() {
  // Keep <defs>
  const defs = edgesLayer.querySelector("defs");
  edgesLayer.innerHTML = "";
  if (defs) edgesLayer.appendChild(defs);

  const offset = 5000; // matches .edges-layer top/left -5000px
  for (const edge of state.edges) {
    const from = state.nodes.find((n) => n.id === edge.from);
    const to = state.nodes.find((n) => n.id === edge.to);
    if (!from || !to) continue;

    const x1 = from.x + from.w / 2 + offset;
    const y1 = from.y + from.h / 2 + offset;
    const x2 = to.x + to.w / 2 + offset;
    const y2 = to.y + to.h / 2 + offset;

    // Shorten endpoint to stop at target node border
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;
    const pad = Math.min(to.w, to.h) / 2 + 6;
    const tx = x2 - (dx / dist) * pad;
    const ty = y2 - (dy / dist) * pad;

    const cx1 = x1 + dx * 0.25;
    const cy1 = y1;
    const cx2 = tx - dx * 0.25;
    const cy2 = ty;

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${tx} ${ty}`);
    path.setAttribute("class", `edge-path${edge.id === selectedEdgeId ? " selected" : ""}`);
    path.setAttribute(
      "marker-end",
      edge.id === selectedEdgeId ? "url(#arrowhead-selected)" : "url(#arrowhead)"
    );
    path.addEventListener("mousedown", (e) => {
      e.stopPropagation();
      selectedEdgeId = edge.id;
      selectedNodeId = null;
      render();
    });

    edgesLayer.appendChild(path);
  }
}

function enableInlineEdit(node, textEl) {
  textEl.contentEditable = "true";
  textEl.focus();
  document.execCommand("selectAll", false, null);

  const finish = () => {
    textEl.contentEditable = "false";
    const nextText = textEl.textContent.trim() || "Untitled";
    if (nextText !== node.text) {
      node.text = nextText;
      pushHistory();
    }
    textEl.textContent = node.text;
  };

  textEl.addEventListener("blur", finish, { once: true });
  textEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      textEl.blur();
    }
  });
}

// Dragging & Resizing Nodes
function onNodeMouseDown(e, node, el, resizeEl) {
  e.stopPropagation();
  if (e.target.isContentEditable) return;

  if (connectMode) {
    handleConnectClick(node.id);
    return;
  }

  selectedNodeId = node.id;
  selectedEdgeId = null;
  render();

  const startMouse = screenToWorld(e.clientX, e.clientY);

  if (e.target === resizeEl) {
    const startW = node.w;
    const startH = node.h;
    const onMove = (ev) => {
      const cur = screenToWorld(ev.clientX, ev.clientY);
      node.w = Math.max(110, Math.round(startW + (cur.x - startMouse.x)));
      node.h = Math.max(48, Math.round(startH + (cur.y - startMouse.y)));
      el.style.width = `${node.w}px`;
      el.style.height = `${node.h}px`;
      renderEdges();
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      pushHistory();
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return;
  }

  const startX = node.x;
  const startY = node.y;
  let moved = false;

  const onMove = (ev) => {
    const cur = screenToWorld(ev.clientX, ev.clientY);
    node.x = Math.round(startX + (cur.x - startMouse.x));
    node.y = Math.round(startY + (cur.y - startMouse.y));
    moved = true;
    const activeEl = nodesLayer.querySelector(`[data-id="${node.id}"]`);
    if (activeEl) {
      activeEl.style.left = `${node.x}px`;
      activeEl.style.top = `${node.y}px`;
    }
    renderEdges();
  };

  const onUp = () => {
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
    if (moved) pushHistory();
  };

  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
}

function handleConnectClick(nodeId) {
  if (!connectSourceId) {
    connectSourceId = nodeId;
    statusBar.textContent = "Now click the target node to connect";
    render();
    return;
  }
  if (connectSourceId !== nodeId) {
    const exists = state.edges.some(
      (e) => e.from === connectSourceId && e.to === nodeId
    );
    if (!exists) {
      state.edges.push({
        id: `e_${Date.now()}`,
        from: connectSourceId,
        to: nodeId,
      });
      pushHistory();
    }
  }
  connectSourceId = null;
  connectMode = false;
  statusBar.textContent =
    "Double-click canvas to add node • Drag background to pan • Scroll to zoom • Double-click node text to edit";
  render();
}

// Panning & Zooming
viewport.addEventListener("mousedown", (e) => {
  if (e.target !== viewport && e.target !== world) return;
  selectedNodeId = null;
  selectedEdgeId = null;
  connectSourceId = null;
  render();

  viewport.classList.add("panning");
  const startX = e.clientX - view.x;
  const startY = e.clientY - view.y;

  const onMove = (ev) => {
    view.x = ev.clientX - startX;
    view.y = ev.clientY - startY;
    applyTransform();
  };
  const onUp = () => {
    viewport.classList.remove("panning");
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
  };
  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
});

viewport.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    zoomAt(factor, e.clientX, e.clientY);
  },
  { passive: false }
);

function zoomAt(factor, clientX, clientY) {
  const nextScale = Math.min(2.5, Math.max(0.25, view.scale * factor));
  const rect = viewport.getBoundingClientRect();
  const mx = clientX - rect.left;
  const my = clientY - rect.top;
  view.x = mx - ((mx - view.x) / view.scale) * nextScale;
  view.y = my - ((my - view.y) / view.scale) * nextScale;
  view.scale = nextScale;
  applyTransform();
}

// Double-click canvas to add node
viewport.addEventListener("dblclick", (e) => {
  if (e.target !== viewport) return;
  const pos = screenToWorld(e.clientX, e.clientY);
  addNode(pos.x - 80, pos.y - 32);
});

function addNode(x, y, shape = "rounded") {
  const isDiamond = shape === "diamond";
  const isSticky = shape === "sticky";
  const w = isDiamond ? 110 : 160;
  const h = isDiamond ? 110 : isSticky ? 120 : 64;
  const color = isSticky ? "#fef08a" : "#ffffff";
  const label = isSticky ? "Note..." : "New Idea";

  const node = {
    id: `n_${Date.now()}`,
    x: Math.round(x),
    y: Math.round(y),
    w,
    h,
    shape,
    text: label,
    color,
  };
  state.nodes.push(node);
  selectedNodeId = node.id;
  selectedEdgeId = null;
  pushHistory();
  render();
}

// Sidebar Drag & Drop + Click to Add
document.querySelectorAll(".shape-item").forEach((item) => {
  item.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData("text/plain", item.dataset.shape);
  });
  item.addEventListener("click", () => {
    const rect = viewport.getBoundingClientRect();
    const center = screenToWorld(rect.width / 2, rect.height / 2);
    addNode(center.x - 70, center.y - 40, item.dataset.shape);
  });
});

viewport.addEventListener("dragover", (e) => {
  e.preventDefault();
});

viewport.addEventListener("drop", (e) => {
  e.preventDefault();
  const shape = e.dataTransfer.getData("text/plain");
  if (!shape) return;
  const pos = screenToWorld(e.clientX, e.clientY);
  const offset = shape === "diamond" ? 55 : 80;
  addNode(pos.x - offset, pos.y - 32, shape);
});

if (btnSidebarConnect) {
  btnSidebarConnect.addEventListener("click", () => btnConnect.click());
}

// Toolbar Actions
btnAddNode.addEventListener("click", () => {
  const rect = viewport.getBoundingClientRect();
  const center = screenToWorld(rect.width / 2, rect.height / 2);
  addNode(center.x - 80 + (Math.random() * 40 - 20), center.y - 32 + (Math.random() * 40 - 20));
});

btnConnect.addEventListener("click", () => {
  connectMode = !connectMode;
  connectSourceId = null;
  statusBar.textContent = connectMode
    ? "Click the source node, then click the target node"
    : "Double-click canvas to add node • Drag background to pan • Scroll to zoom • Double-click node text to edit";
  render();
});

document.querySelectorAll(".color-swatch").forEach((swatch) => {
  swatch.addEventListener("click", () => {
    if (!selectedNodeId) return;
    const node = state.nodes.find((n) => n.id === selectedNodeId);
    if (!node) return;
    node.color = swatch.dataset.color;
    pushHistory();
    render();
  });
});

btnUndo.addEventListener("click", undo);
btnRedo.addEventListener("click", redo);

function deleteSelected() {
  if (selectedNodeId) {
    state.nodes = state.nodes.filter((n) => n.id !== selectedNodeId);
    state.edges = state.edges.filter(
      (e) => e.from !== selectedNodeId && e.to !== selectedNodeId
    );
    selectedNodeId = null;
    pushHistory();
    render();
  } else if (selectedEdgeId) {
    state.edges = state.edges.filter((e) => e.id !== selectedEdgeId);
    selectedEdgeId = null;
    pushHistory();
    render();
  }
}

btnDelete.addEventListener("click", deleteSelected);

btnZoomIn.addEventListener("click", () => {
  const r = viewport.getBoundingClientRect();
  zoomAt(1.15, r.width / 2, r.height / 2);
});

btnZoomOut.addEventListener("click", () => {
  const r = viewport.getBoundingClientRect();
  zoomAt(0.85, r.width / 2, r.height / 2);
});

btnZoomReset.addEventListener("click", () => {
  view = { x: 0, y: 0, scale: 1 };
  applyTransform();
});

// Keyboard Shortcuts
window.addEventListener("keydown", (e) => {
  if (document.activeElement?.isContentEditable) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    undo();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
    e.preventDefault();
    redo();
  } else if (e.key === "Delete" || e.key === "Backspace") {
    deleteSelected();
  }
});

// Export as PNG
btnExport.addEventListener("click", () => {
  if (state.nodes.length === 0) return;

  const pad = 60;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of state.nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.w);
    maxY = Math.max(maxY, n.y + n.h);
  }

  const width = maxX - minX + pad * 2;
  const height = maxY - minY + pad * 2;
  const offscreen = document.createElement("canvas");
  offscreen.width = width * 2;
  offscreen.height = height * 2;
  const ctx = offscreen.getContext("2d");
  ctx.scale(2, 2);

  // Background
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, width, height);

  const ox = -minX + pad;
  const oy = -minY + pad;

  // Draw Edges
  ctx.strokeStyle = "#64748b";
  ctx.fillStyle = "#64748b";
  ctx.lineWidth = 2;
  for (const edge of state.edges) {
    const from = state.nodes.find((n) => n.id === edge.from);
    const to = state.nodes.find((n) => n.id === edge.to);
    if (!from || !to) continue;

    const x1 = from.x + from.w / 2 + ox;
    const y1 = from.y + from.h / 2 + oy;
    const x2 = to.x + to.w / 2 + ox;
    const y2 = to.y + to.h / 2 + oy;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;
    const stopPad = Math.min(to.w, to.h) / 2 + 6;
    const tx = x2 - (dx / dist) * stopPad;
    const ty = y2 - (dy / dist) * stopPad;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.bezierCurveTo(x1 + dx * 0.25, y1, tx - dx * 0.25, ty, tx, ty);
    ctx.stroke();

    const angle = Math.atan2(ty - (ty - dy * 0.25), tx - (tx - dx * 0.25));
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - 10 * Math.cos(angle - Math.PI / 6), ty - 10 * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(tx - 10 * Math.cos(angle + Math.PI / 6), ty - 10 * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  }

  // Draw Nodes
  ctx.font = "500 14px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const n of state.nodes) {
    const x = n.x + ox;
    const y = n.y + oy;
    ctx.fillStyle = n.color || "#ffffff";
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, n.w, n.h, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.fillText(n.text, x + n.w / 2, y + n.h / 2, n.w - 20);
  }

  const link = document.createElement("a");
  link.download = "mindmap-studio.png";
  link.href = offscreen.toDataURL("image/png");
  link.click();
});

// Init
applyTransform();
render();
