import { useSearchParams } from 'react-router'
import { DeviceApproval } from '@/features/auth'
import { CardPage } from '@/shared/layouts/CardPage'

/** `/device?code=WDJB-MJHT`: the link `orchestragent login` prints (UI-SPEC 6.16). Needs a signed-in person. */
export function DeviceApprovalPage() {
  const [params, setParams] = useSearchParams()
  return (
    <CardPage width="md">
      <DeviceApproval
        code={params.get('code')}
        onCodeChange={(code) => setParams(code === null ? {} : { code })}
      />
    </CardPage>
  )
}
