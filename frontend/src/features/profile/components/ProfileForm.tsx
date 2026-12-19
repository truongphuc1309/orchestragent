import { useId, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import type { Me } from '@/features/auth'
import { ApiError } from '@/shared/api/errors'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Textarea } from '@/shared/ui/textarea'
import { useUpdateProfile } from '../hooks'
import { bioError, nameError } from '../rules'

type Errors = { name: string | null; bio: string | null }

const NO_ERRORS: Errors = { name: null, bio: null }

/** The field a refusal of the server is about, or null when it is about none. */
function serverErrors(error: Error): Errors | null {
  if (!(error instanceof ApiError) || error.code === null || error.detail === null) return null
  if (error.code.startsWith('profile.name_')) return { name: error.detail, bio: null }
  if (error.code.startsWith('profile.bio_')) return { name: null, bio: error.detail }
  return null
}

/**
 * Name and about text of the signed-in person, and their email to look at. The fields take their values once: a later
 * change of `me` (a new picture) leaves what is being typed alone.
 */
export function ProfileForm({ me }: { me: Me }) {
  const id = useId()
  const [name, setName] = useState(me.displayName)
  const [bio, setBio] = useState(me.bio)
  const [errors, setErrors] = useState(NO_ERRORS)
  const nameField = useRef<HTMLInputElement>(null)
  const bioField = useRef<HTMLTextAreaElement>(null)
  const update = useUpdateProfile()

  function show(next: Errors) {
    setErrors(next)
    if (next.name !== null) nameField.current?.focus()
    else if (next.bio !== null) bioField.current?.focus()
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (update.isPending) return
    const found = { name: nameError(name), bio: bioError(bio) }
    show(found)
    if (found.name !== null || found.bio !== null) return
    update.mutate(
      { displayName: name, bio },
      {
        onSuccess: (saved) => {
          // As the server stored them (spaces at the ends removed), unless the person has typed on meanwhile.
          setName((current) => (current === name ? saved.displayName : current))
          setBio((current) => (current === bio ? saved.bio : current))
          toast.success('Profile saved')
        },
        onError: (error) => {
          const refused = serverErrors(error)
          if (refused) show(refused)
          else toast.error('Could not save your profile. Try again in a moment.')
        },
      },
    )
  }

  return (
    <form noValidate onSubmit={save} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-name`}>Name</Label>
        <Input
          ref={nameField}
          id={`${id}-name`}
          autoComplete="name"
          required
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setErrors((current) => ({ ...current, name: null }))
          }}
          aria-invalid={errors.name !== null}
          aria-describedby={errors.name === null ? undefined : `${id}-name-error`}
        />
        {errors.name !== null && (
          <p id={`${id}-name-error`} role="alert" className="text-xs text-danger">
            {errors.name}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-email`}>Email</Label>
        <Input
          id={`${id}-email`}
          type="email"
          readOnly
          value={me.email}
          aria-describedby={`${id}-email-help`}
          className="cursor-not-allowed bg-muted text-muted-foreground"
        />
        <p id={`${id}-email-help`} className="text-xs text-muted-foreground">
          Comes from your Google account.
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-bio`}>About you</Label>
        <Textarea
          ref={bioField}
          id={`${id}-bio`}
          rows={4}
          placeholder="Tell your team a little about yourself"
          value={bio}
          onChange={(event) => {
            setBio(event.target.value)
            setErrors((current) => ({ ...current, bio: null }))
          }}
          aria-invalid={errors.bio !== null}
          aria-describedby={errors.bio === null ? `${id}-bio-help` : `${id}-bio-error ${id}-bio-help`}
        />
        {errors.bio !== null && (
          <p id={`${id}-bio-error`} role="alert" className="text-xs text-danger">
            {errors.bio}
          </p>
        )}
        <p id={`${id}-bio-help`} className="text-xs text-muted-foreground">
          Shown on your profile to other members.
        </p>
      </div>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={update.isPending}>
          Save changes
        </Button>
      </div>
    </form>
  )
}
