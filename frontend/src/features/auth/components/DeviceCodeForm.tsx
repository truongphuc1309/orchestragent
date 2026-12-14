import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { normalizeConnectionCode } from '../connectionCode'

const INVALID = 'Enter the 8 letters shown in your terminal, for example WDJB-MJHT.'

/** Asks for the connection code when the link had none (or a code that cannot be one). */
export function DeviceCodeForm({
  initialValue = '',
  onSubmit,
}: {
  initialValue?: string
  onSubmit: (userCode: string) => void
}) {
  const id = useId()
  const [value, setValue] = useState(initialValue)
  const [invalid, setInvalid] = useState(initialValue !== '' && normalizeConnectionCode(initialValue) === null)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const code = normalizeConnectionCode(value)
    if (code === null) {
      setInvalid(true)
      return
    }
    onSubmit(code)
  }

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={submit}>
      <h1 className="text-center text-xl leading-6 font-semibold">Connect a computer</h1>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-code`}>Enter the code shown in your terminal</Label>
        <Input
          id={`${id}-code`}
          fieldSize="lg"
          className="font-mono tracking-widest uppercase"
          placeholder="XXXX-XXXX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={value}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-error` : undefined}
          onChange={(event) => {
            setValue(event.target.value)
            setInvalid(false)
          }}
        />
        {invalid && (
          <p id={`${id}-error`} className="text-xs text-destructive">
            {INVALID}
          </p>
        )}
      </div>
      <Button type="submit" variant="primary" className="h-10 w-full">
        Continue
      </Button>
    </form>
  )
}
