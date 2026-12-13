import './style.css';

const portalScript = document.createElement('script');
portalScript.src = '/app.js';
portalScript.defer = true;
document.body.appendChild(portalScript);
