import { createRoot } from 'react-dom/client'
import { SnapshotSite } from './MarketArchive'

createRoot(document.getElementById('root')!).render(<SnapshotSite path={window.location.pathname}/>)
