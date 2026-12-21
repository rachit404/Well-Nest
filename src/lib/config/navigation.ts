import { Landmark, LayoutDashboard, ListChecks, Settings, Shirt, Wallet, type LucideIcon } from 'lucide-react';

export type AppNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const APP_NAVIGATION: readonly AppNavItem[] = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/finances', label: 'Finances', icon: Wallet },
  { href: '/pb', label: 'PassBook', icon: Landmark },
  { href: '/tasks', label: 'Tasks', icon: ListChecks },
  { href: '/wardrobe', label: 'Wardrobe', icon: Shirt },
  { href: '/settings', label: 'Settings', icon: Settings },
];
