# Embed the Galaxiora breathing timer

Use the [English setup page](https://galaxiora.com/en/widgets/breathing) or [Ukrainian setup page](https://galaxiora.com/uk/widgets/breathing). Each has a preview, a localized iframe title and a single copyable HTML snippet. Insert it into a custom HTML block. If your site uses a Content Security Policy, its existing frame-src policy must permit https://galaxiora.com. The timer works without accounts, API keys or partner JavaScript.

The normal Yoga page and the guest widget share the same three four-minute practices. The page offers its existing personal practice log. The widget runs locally in the guest's browser and links back to the corresponding Yoga page. The link has a fixed referral campaign identifying this widget. Embedded visits do not create Galaxiora tool completions or page views in either analytics client.

## Optional events for a partner with consent

Call `updateWidgetConsent` when your consent manager reports the visitor’s choice. The example waits for the widget to acknowledge the subscription, including after a frame reload. A plain iframe sends no event messages.

```js
const frame = document.querySelector('iframe[src*="/embed/breathing"]');
const origin = 'https://galaxiora.com';

let consent = false;
let retry;
function sync() {
  clearInterval(retry);
  const type = consent ? 'galaxiora.breathing.subscribe' : 'galaxiora.breathing.unsubscribe';
  const send = () => frame.contentWindow?.postMessage({type, version: 1}, origin);
  send();
  if (consent) retry = setInterval(send, 1000);
}
function updateWidgetConsent(granted) {
  consent = granted === true;
  sync();
}
frame.addEventListener('load', sync);
window.addEventListener('pagehide', () => clearInterval(retry));

window.addEventListener('message', event => {
  if (event.origin !== origin || event.source !== frame.contentWindow) return;
  const {type, version, action} = event.data ?? {};
  if (version !== 1 || !consent) return;
  if (type === 'galaxiora.breathing.subscribed') { clearInterval(retry); return; }
  if (type !== 'galaxiora.breathing.event') return;
  if (!['start', 'complete', 'open'].includes(action)) return;
  // Send to your existing analytics only while your visitor's consent is in force.
});
```

`start` is a deliberate start. Resuming after a pause does not count again. `complete` means all cycles ended, and `open` means the visitor activated the link to the original tool. Events contain only the type, protocol version and action. Referral sessions on Galaxiora are a separate measure, subject to its consent settings.
