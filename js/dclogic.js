// Base de la lógica de pantallas: guarda el estado y avisa cuando hay que volver a pintar.
export class DCLogic {
  constructor(props) { this.props = props || {}; this.state = {}; this._alCambiar = null; }
  setState(cambio) {
    this.state = { ...this.state, ...(cambio || {}) };
    if (this._alCambiar) this._alCambiar();
  }
}
