import { renderAdminPage } from './admin.mjs';

export function renderDeveloperPage() {
  return renderAdminPage({ mode: 'developer' });
}
