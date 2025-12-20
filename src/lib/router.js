export class Router {
    constructor(routes) {
        this.routes = routes;
        this.root = document.getElementById('app');
        window.addEventListener('hashchange', () => this.handleRoute());
        window.addEventListener('load', () => this.handleRoute());
    }

    async handleRoute() {
        const hash = window.location.hash.slice(1) || '/';
        const route = this.routes[hash] || this.routes['/'];

        if (route) {
            this.root.innerHTML = '';
            // If the route component is a function, call it. If it returns an element, append it.
            // If it returns a string, set innerHTML.
            const component = await route();
            if (typeof component === 'string') {
                this.root.innerHTML = component;
            } else if (component instanceof HTMLElement) {
                this.root.appendChild(component);
            }
        }
    }
}
