import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import AnimatedContent from './AnimatedContent';
import { enhanceLanguageSwitch } from './language-switch';

function existingChild(node, index) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (node.nodeType !== Node.ELEMENT_NODE) return null;

  const props = {};
  for (const { name, value } of node.attributes) {
    props[name === 'class' ? 'className' : name] = value;
  }

  // The page owns the existing links and translated text. Hydration keeps
  // those DOM nodes in place while AnimatedContent animates their outer boxes.
  if (node.matches('.work__intro, #workFilters, #workGrid')) {
    props.suppressHydrationWarning = true;
  }
  props.key = index;
  props.dangerouslySetInnerHTML = { __html: node.innerHTML };
  return createElement(node.localName, props);
}

function enhance(mount) {
  const content = mount.firstElementChild;
  if (!content?.classList.contains("animated-content")) return;

  hydrateRoot(
    mount,
    <AnimatedContent
      className={content.className}
      data-page-node-id={content.dataset.pageNodeId}
      distance={100}
      direction="vertical"
      duration={0.8}
      ease="power3.out"
      blur={0}
      stagger={0.08}
      threshold={0.1}
      style={{ visibility: 'visible' }}
    >
      {Array.from(content.childNodes, existingChild)}
    </AnimatedContent>
  );
}

function enhanceHomepage() {
  enhanceLanguageSwitch();
  const profile = document.querySelector(".profile-details");
  for (const mount of document.querySelectorAll("[data-animated-content]")) {
    if (!profile || profile.open || !profile.contains(mount)) enhance(mount);
  }
  if (profile && !profile.open) {
    profile.addEventListener("toggle", () => {
      if (profile.open) profile.querySelectorAll("[data-animated-content]").forEach(enhance);
    }, { once: true });
  }

  // The resume and project disclosures can move subsequent scroll triggers.
  document.addEventListener('toggle', (event) => {
    if (event.target instanceof HTMLDetailsElement) ScrollTrigger.refresh(true);
  }, true);
}

// The earlier i18n listener restores the selected language before hydration.
document.addEventListener('DOMContentLoaded', enhanceHomepage, { once: true });
