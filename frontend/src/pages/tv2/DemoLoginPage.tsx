import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiMessage } from '../../api/tv2';
import { Button, InlineBanner, SelectInput, TextInput } from '../../components/ui/Primitives';
import { useFoundationSession } from '../../context/foundationSessionContext';

const accounts = [
  { value: '+12025550100', label: 'Admin' },
  { value: '+12025550101', label: 'Staff' },
  { value: '+12025550102', label: 'Customer' },
  { value: '+12025550103', label: 'Customer đồng đội' },
];

const destinations = {
  admin: '/admin/branches',
  staff: '/ops/maintenance',
  customer: '/availability',
};

const tournamentDestinations = {
  admin: '/admin/tournaments',
  staff: '/ops/tournaments',
  customer: '/tournaments',
};

export default function DemoLoginPage() {
  const { loading, login } = useFoundationSession();
  const navigate = useNavigate();
  const navigationState = useLocation().state;
  const fromTournament = navigationState?.fromTournament === true;
  const registrationTournamentId: unknown = navigationState?.registrationTournamentId;
  const [identifier, setIdentifier] = useState(accounts[2].value);
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || pending) return;
    setPending(true);
    setError('');
    try {
      const account = await login(identifier, password);
      if(account.role==='coach'){navigate('/coach',{replace:true});return;}
      const target = account.role === 'customer' && typeof registrationTournamentId === 'string'
        ? `/tournaments/${encodeURIComponent(registrationTournamentId)}`
        : (fromTournament ? tournamentDestinations : destinations)[account.role];
      navigate(navigationState?.demoTournamentMode ? '/demo' + target : target, { replace: true });
    } catch (cause) {
      setError(apiMessage(cause));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-screen bg-canvas flex items-center justify-center px-4 py-10">
      <form onSubmit={signIn} className="card-surface w-full max-w-md p-6 space-y-5">
        <h1 className="text-2xl font-bold text-ink">Đăng nhập</h1>
        <p className="text-sm text-ink-secondary">Chọn tài khoản và nhập mật khẩu để tiếp tục.</p>
        <SelectInput label="Tài khoản" options={accounts}
          value={identifier} onChange={event => setIdentifier(event.target.value)} />
        <TextInput label="Mật khẩu" type="password" autoComplete="current-password" required
          value={password} onChange={event => setPassword(event.target.value)} />
        {error && <InlineBanner tone="danger" title="Không thể đăng nhập" description={error} />}
        <Button variant="primary" type="submit" loading={loading || pending}>Đăng nhập</Button>
        <Link to="/login" className="block text-sm font-semibold text-brand">Đăng nhập chung</Link>
      </form>
    </main>
  );
}
