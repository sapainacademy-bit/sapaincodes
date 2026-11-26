import { redirect } from 'next/navigation';
import { getMember } from '@/lib/supabase/server';
import Desk from '@/components/Desk';
import NotOnTeam from '@/components/NotOnTeam';

export const dynamic = 'force-dynamic';

export default async function DeskPage() {
  const { user, member } = await getMember();
  if (!user) redirect('/login');
  if (!member) return <NotOnTeam email={user.email} />;
  // Only plain fields go to the browser.
  return (
    <Desk
      user={{ id: user.id, email: user.email }}
      member={{ role: member.role, display_name: member.display_name, email: member.email, counsellor_id: member.counsellor_id }}
    />
  );
}
