import { useLocation } from 'react-router'

/** Shows the current address, so a test can see where a link or a navigation went. */
export function Where() {
  const location = useLocation()
  return <p data-testid="where">{location.pathname}</p>
}
