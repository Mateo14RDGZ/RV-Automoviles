// Estado de cobro de un viaje: Cobrado (verde) o Pendiente (naranja)
const CobroBadge = ({ cobrado, className = '' }) => (
  <span className={`ios-badge ${cobrado ? 'ios-badge-green' : 'ios-badge-orange'} ${className}`}>
    {cobrado ? 'Cobrado' : 'Pendiente'}
  </span>
);

export default CobroBadge;
