import { useState } from 'react'
import { Link } from 'react-router-dom'
import { changePassword } from '../../services/profileService'

const inputClass = 'input-field w-full px-4 py-2.5 lg:py-2 rounded-xl text-base shadow-sm'
const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' }

// A password box with an eye button to show what was typed. On phones it is a row of a white group
// (styles/profile.css: .pf-row), on desktop a label over a box, like the other My Account sections.
function PasswordField({ id, label, value, onChange, autoComplete, describedBy }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="pf-row">
      <label htmlFor={id} className="block text-gray-800 font-semibold mb-1 text-sm flex items-center gap-2">
        <i className="bx bx-lock-alt text-base" style={{ color: '#2474b6' }} aria-hidden="true"></i>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-describedby={describedBy}
          className={inputClass}
          style={{ paddingRight: '2.75rem' }}
          required
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={shown}
          className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg flex items-center justify-center text-gray-500 [@media(hover:hover)]:hover:text-[#22306a]"
        >
          <i className={`bx ${shown ? 'bx-hide' : 'bx-show'} text-xl`} aria-hidden="true"></i>
        </button>
      </div>
    </div>
  )
}

// One line of the checklist under the boxes: grey until it is met, then green with a tick
function Rule({ met, children }) {
  return (
    <li className={`flex items-center gap-2 ${met ? 'text-emerald-700' : 'text-gray-500'}`}>
      <i className={`bx ${met ? 'bx-check-circle' : 'bx-circle'} text-lg`} aria-hidden="true"></i>
      {children}
      <span className="sr-only">{met ? ' (done)' : ' (not yet)'}</span>
    </li>
  )
}

// My Account > Password: current password, new password twice, then Change Password.
// The checklist follows the same rules as the server (backend/api/users/change-password.php).
export default function ChangePasswordForm() {
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState([])
  const [success, setSuccess] = useState(false)
  const [saving, setSaving] = useState(false)

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors([])
    setSuccess(false)
  }
  const longEnough = form.newPassword.length >= 6
  const different = form.newPassword !== '' && form.newPassword !== form.currentPassword
  const matching = form.newPassword !== '' && form.newPassword === form.confirmPassword

  const handleSubmit = async (e) => {
    e.preventDefault()
    const problems = []
    if (!form.currentPassword) problems.push('Please enter your current password.')
    if (!longEnough) problems.push('Your new password must be at least 6 characters.')
    else if (!different) problems.push('Your new password must be different from your current password.')
    if (longEnough && !matching) problems.push('The new passwords do not match.')
    if (problems.length) {
      setErrors(problems)
      return
    }
    setSaving(true)
    setErrors([])
    try {
      const data = await changePassword(form)
      if (data.success) {
        setForm(EMPTY)
        setSuccess(true)
      } else {
        setErrors(data.errors || [data.error || 'Could not change your password.'])
      }
    } catch {
      setErrors(['Could not reach the server. Please try again.'])
    } finally {
      setSaving(false)
    }
  }

  return (
    <form id="passwordForm" onSubmit={handleSubmit} noValidate className="min-h-full flex flex-col lg:block lg:min-h-0">
      {errors.length > 0 && (
        <div id="passwordErrors" role="alert" className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {errors.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </div>
      )}
      {success && (
        <div id="passwordSuccess" role="status" className="mb-5 p-3.5 bg-green-50 border border-green-200 rounded-xl text-green-800 text-sm">
          Your password has been changed. You are still logged in, and we sent you an email about it.
        </div>
      )}

      <div className="lg:max-w-md">
        <h3 className="pf-heading lg:hidden">Password</h3>
        <div className="pf-group grid grid-cols-1 lg:gap-y-3">
          <PasswordField
            id="currentPassword"
            label="Current password"
            value={form.currentPassword}
            onChange={set('currentPassword')}
            autoComplete="current-password"
          />
          <PasswordField
            id="newPassword"
            label="New password"
            value={form.newPassword}
            onChange={set('newPassword')}
            autoComplete="new-password"
            describedBy="passwordRules"
          />
          <PasswordField
            id="confirmPassword"
            label="Confirm new password"
            value={form.confirmPassword}
            onChange={set('confirmPassword')}
            autoComplete="new-password"
            describedBy="passwordRules"
          />
        </div>
        <ul id="passwordRules" className="text-sm space-y-1 mt-3 px-1 lg:px-0">
          <Rule met={longEnough}>At least 6 characters</Rule>
          <Rule met={different}>Different from your current password</Rule>
          <Rule met={matching}>Both new passwords match</Rule>
        </ul>
        <p className="text-sm text-gray-600 mt-3 px-1 lg:px-0">
          Forgot your current password?{' '}
          <Link to="/forgot-password" className="text-[#2474b6] font-semibold [@media(hover:hover)]:hover:text-[#1a2550]">
            Reset it by email
          </Link>
        </p>
      </div>

      {/* Phones: pinned to the bottom like Save Changes; desktop: under the form on the right */}
      <div className="flex-1 min-h-6 lg:hidden" aria-hidden="true"></div>
      <div className="profile-savebar sticky bottom-0 z-20 -mx-5 sm:-mx-7 lg:-mx-6 xl:-mx-7 lg:mt-5 px-5 sm:px-7 lg:px-6 xl:px-7 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:pb-0 bg-white lg:bg-white/95 border-t border-gray-100 lg:border-0 flex lg:justify-end">
        <button
          type="submit"
          disabled={saving}
          className="btn-primary w-full lg:w-auto min-h-12 justify-center inline-flex items-center gap-2 px-8 text-white font-bold text-base rounded-xl shadow-lg"
        >
          <i className="bx bx-lock-alt text-lg" aria-hidden="true"></i>
          {saving ? 'Changing...' : 'Change Password'}
        </button>
      </div>
    </form>
  )
}
