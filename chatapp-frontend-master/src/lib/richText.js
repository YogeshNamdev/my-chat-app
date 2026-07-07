const allowedTags = new Set([
  "B",
  "BR",
  "DIV",
  "EM",
  "I",
  "LI",
  "OL",
  "P",
  "SPAN",
  "STRONG",
  "U",
  "UL",
]);

const escapeHtml = (value = "") =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const plainTextToHtml = (value = "") =>
  escapeHtml(value).replace(/\n/g, "<br>");

const getNodeText = (html = "") => {
  if (typeof document === "undefined") return html.replace(/<[^>]+>/g, "");

  const element = document.createElement("div");
  element.innerHTML = html;
  return element.textContent || "";
};

const sanitizeRichText = (html = "") => {
  if (typeof document === "undefined") return html;

  const template = document.createElement("template");
  template.innerHTML = html;

  const sanitizeNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return node.cloneNode();
    if (node.nodeType !== Node.ELEMENT_NODE) return document.createTextNode("");

    const tagName = node.tagName.toUpperCase();
    const safeTagName = allowedTags.has(tagName) ? tagName.toLowerCase() : "span";
    const safeNode = document.createElement(safeTagName);
    const textAlign = node.style?.textAlign;

    if (["left", "center", "right", "justify"].includes(textAlign)) {
      safeNode.style.textAlign = textAlign;
    }

    node.childNodes.forEach((child) => {
      safeNode.appendChild(sanitizeNode(child));
    });

    return safeNode;
  };

  const container = document.createElement("div");
  template.content.childNodes.forEach((node) => {
    container.appendChild(sanitizeNode(node));
  });

  return container.innerHTML;
};

const isRichTextContent = (content = "") => /<\/?[a-z][\s\S]*>/i.test(content);

const isEmptyRichText = (html = "") =>
  getNodeText(html).replace(/\u00a0/g, " ").trim().length === 0;

export {
  escapeHtml,
  getNodeText,
  isEmptyRichText,
  isRichTextContent,
  plainTextToHtml,
  sanitizeRichText,
};
