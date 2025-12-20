import { Router } from './lib/router.js';
import { CalendarPage } from './pages/CalendarPage.js';
import { SettingsPage } from './pages/SettingsPage.js';
import { loadDepartments } from './services/store.js';

// Initialize data
loadDepartments();

// Define routes
const routes = {
    '/': CalendarPage,
    '/settings': SettingsPage
};

// Initialize router
new Router(routes);
