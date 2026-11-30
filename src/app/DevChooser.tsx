/**
 * The page behind a plain `?dev`: two doors for the developer. *Test the game* is the game with the
 * developer panel (T: cheats, skipping days); *Workshop* is the second world, where every 3D thing and the
 * SQL curriculum are laid out for review (src/workshop/). Neither door starts the other one.
 */
export function DevChooser() {
  return (
    <div className="dev-choose">
      <h1>Query Truck · Developer</h1>
      <p>What do you want to do?</p>
      <div className="dev-choose-cards">
        <a className="wood-panel dev-choose-card" href="?dev=game">
          <span className="dev-choose-icon">🎮</span>
          <strong>Test the game</strong>
          <small>Play the real game with cheats: press T for coins, days, weeks and more.</small>
        </a>
        <a className="wood-panel dev-choose-card" href="?workshop">
          <span className="dev-choose-icon">🏗️</span>
          <strong>Workshop</strong>
          <small>World building: the truck and every upgrade, customers, characters, places and the SQL curriculum. The game does not run.</small>
        </a>
      </div>
    </div>
  );
}
