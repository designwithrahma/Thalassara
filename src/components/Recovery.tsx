import { useDialog } from './useDialog';
/** A lost GPU cannot safely resume; contain focus on the explicit reload action. */
export default function Recovery({message}:{message:string}) {
  const ref=useDialog(()=>{});
  return <div className="modal-backdrop">
    <div ref={ref} className="settings-panel" role="dialog" aria-modal="true" aria-labelledby="recovery-title" tabIndex={-1}>
      <h2 id="recovery-title">Return to the surface</h2>
      <p role="alert">{message}</p>
      <button onClick={()=>location.reload()}>Reload saved expedition</button>
    </div>
  </div>;
}
