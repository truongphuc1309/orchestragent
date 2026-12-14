import { normalizeConnectionCode } from '../connectionCode'
import { DeviceCodeForm } from './DeviceCodeForm'
import { DeviceRequestView } from './DeviceRequestView'

/**
 * The device page: the code form when the link has no usable code, else the request behind the code. The code
 * lives in the URL (`/device?code=...`), so the page owns it and passes changes up.
 */
export function DeviceApproval({
  code,
  onCodeChange,
}: {
  code: string | null
  onCodeChange: (code: string | null) => void
}) {
  const userCode = code === null ? null : normalizeConnectionCode(code)
  if (userCode === null) return <DeviceCodeForm initialValue={code ?? ''} onSubmit={onCodeChange} />
  return <DeviceRequestView key={userCode} userCode={userCode} onEnterAnotherCode={() => onCodeChange(null)} />
}
