import { useSearchParams } from 'react-router'
import { GoogleSignIn } from '@/features/auth'
import { CardPage } from '@/shared/layouts/CardPage'

/** `/sign-in?returnTo=...&error=...&notice=...` (UI-SPEC 6.1). */
export function SignInPage() {
  const [params] = useSearchParams()
  return (
    <CardPage>
      <GoogleSignIn returnTo={params.get('returnTo')} error={params.get('error')} notice={params.get('notice')} />
    </CardPage>
  )
}
