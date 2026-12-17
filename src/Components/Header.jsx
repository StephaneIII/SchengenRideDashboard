export default function Header({ currentView }) {
    return (
        <header className="site-header">
            <a
                className="site-header-home"
                href="/"
                aria-current={currentView === 'home' ? 'page' : undefined}
            >
                Home
            </a>
            <a className="site-brand" href="/" aria-label="SchengenRideAPI home">
                SchengenRideAPI
            </a>
            <nav className="site-navigation" aria-label="Dashboard pages">
                <a href="/?view=graphs" aria-current={currentView === 'graphs' ? 'page' : undefined}>Graphs</a>
                <a href="/?view=private" aria-current={currentView === 'private' ? 'page' : undefined}>Private</a>
            </nav>
        </header>
    );
}