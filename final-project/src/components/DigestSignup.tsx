import type { FormEvent } from 'react';
import Button from '@/components/stratalui/ui/button';
import Input from '@/components/stratalui/ui/input';
import { toast } from '@/components/stratalui/ui/toast';

export default function DigestSignup() {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem('email') as HTMLInputElement | null;
    if (!input?.value.trim()) {
      toast('add an email first', 'this is a demo form. nothing is stored.');
      return;
    }
    input.value = '';
    toast('demo signup', 'nothing was saved. this form is only a preview.');
  };

  return (
    <form className="signup" onSubmit={submit}>
      <label className="mono-label" htmlFor="digest-email">email</label>
      <div className="signup-row">
        <Input
          id="digest-email"
          name="email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          describedBy="digest-note"
        />
        <Button type="submit" variant="primary">join the demo</Button>
      </div>
      <p className="mono-label" id="digest-note">demo only. this form stores nothing.</p>
    </form>
  );
}
