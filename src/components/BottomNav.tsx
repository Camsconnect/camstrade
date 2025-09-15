import { NavLink } from 'react-router-dom';
import { LineChart, CandlestickChart, List, History, PlaySquare, Settings, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/', label: 'Chart', icon: LineChart },
  { href: '/trade', label: 'Trade', icon: CandlestickChart },
  { href: '/positions', label: 'Positions', icon: List },
  { href: '/history', label: 'History', icon: History },
  { href: '/replay', label: 'Replay', icon: PlaySquare },
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: '/system-check', label: 'Check', icon: ShieldCheck },
];

const BottomNav = () => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-10 border-t bg-background/95 backdrop-blur-sm">
      <div className="flex h-16 items-center justify-around">
        {navItems.map((item) => (
          <NavLink
            key={item.href}
            to={item.href}
            end={item.href === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-1 text-muted-foreground transition-colors hover:text-foreground',
                isActive && 'text-primary'
              )
            }
          >
            <item.icon className="h-5 w-5" />
            <span className="text-xs font-medium">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
};

export default BottomNav;