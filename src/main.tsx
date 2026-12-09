import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { I18nProvider } from './i18n';
import { REPORT_CSS } from './lib/reportStyles';
import './index.css';

// 报告样式在页面与导出 HTML 中共用，这里注入一次
const style = document.createElement('style');
style.textContent = REPORT_CSS;
document.head.appendChild(style);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
);
