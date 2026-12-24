<template>
  <nav
    :aria-label="t('nav.menu')"
    class="w-16 md:w-60 bg-sidebar text-sidebar-foreground border-e border-sidebar-border flex flex-col justify-between overflow-y-auto"
  >
    <div class="p-2 md:p-3">
      <div
        v-for="section in navSections"
        :key="section.key"
        role="group"
        :aria-label="section.label"
        class="space-y-1 [&:not(:first-child)]:mt-3 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-sidebar-border [&:not(:first-child)]:pt-3"
      >
        <p
          class="hidden md:block px-2 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {{ section.label }}
        </p>
        <RouterLink
          v-for="navItem in section.items"
          :key="navItem.path"
          :to="navItem.path"
          :aria-label="navItem.label"
          :title="navItem.label"
          class="group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium cursor-pointer overflow-hidden whitespace-nowrap text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          active-class="is-active bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
        >
          <span
            class="absolute inset-y-1.5 start-0 w-1 rounded-full bg-sidebar-primary opacity-0 transition-opacity group-[.is-active]:opacity-100"
          />
          <component :is="navItem.icon" class="h-5 w-5 shrink-0" />
          <span class="hidden md:inline truncate">{{ navItem.label }}</span>
        </RouterLink>
      </div>
    </div>

    <div class="p-2 md:p-3 border-t border-sidebar-border">
      <RouterLink
        to="/password"
        :aria-label="t('access.changePassword')"
        :title="t('access.changePassword')"
        class="mb-2 flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent"
        active-class="bg-sidebar-accent text-primary"
      >
        <KeyRound class="h-5 w-5 shrink-0" /><span class="hidden md:inline">{{
          t('access.changePassword')
        }}</span>
      </RouterLink>
      <button
        @click="handleLogout"
        :aria-label="t('nav.logout')"
        :title="t('nav.logout')"
        class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-start text-sm font-medium cursor-pointer overflow-hidden whitespace-nowrap text-sidebar-foreground/80 transition-colors hover:bg-destructive/10 hover:text-destructive"
      >
        <LogOut class="h-5 w-5 shrink-0" />
        <span class="hidden md:inline truncate">{{ t('nav.logout') }}</span>
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import {
  ClipboardList,
  GitBranchPlus,
  HandCoins,
  KeyRound,
  ScissorsLineDashed,
  Spool,
  Truck,
  Scissors,
  Users,
  ShieldCheck,
  LogOut,
  Settings,
  MapPinned,
  Bell,
  History,
} from 'lucide-vue-next';
import { computed, type Component } from 'vue';
import { useI18n } from 'vue-i18n';
import { can, logout } from '../auth';

const { t } = useI18n();
type NavItem = {
  path: string;
  label: string;
  icon: Component;
  permission?: string;
};
type NavSection = { key: string; label: string; items: NavItem[] };

const navSections = computed(() => {
  const sections: NavSection[] = [
    {
      key: 'menu',
      label: t('nav.menu'),
      items: [
        {
          path: '/required-informations',
          label: t('nav.informations'),
          icon: Spool,
          permission: 'informations.read',
        },
        {
          path: '/alterations',
          label: t('nav.alterations'),
          icon: HandCoins,
          permission: 'alterations.read',
        },
        {
          path: '/extras',
          label: t('nav.extras'),
          icon: GitBranchPlus,
          permission: 'extras.read',
        },
        {
          path: '/models',
          label: t('nav.models'),
          icon: ScissorsLineDashed,
          permission: 'models.read',
        },
        {
          path: '/tailors',
          label: t('nav.tailors'),
          icon: Scissors,
          permission: 'tailors.read',
        },
        {
          path: '/couriers',
          label: t('nav.couriers'),
          icon: Truck,
          permission: 'couriers.read',
        },
        {
          path: '/customers',
          label: t('nav.customers'),
          icon: Users,
          permission: 'customers.read',
        },
        {
          path: '/payout-requests',
          label: t('nav.payoutRequests'),
          icon: HandCoins,
          permission: 'payouts.read',
        },
        {
          path: '/orders',
          label: t('nav.orders'),
          icon: ClipboardList,
          permission: 'orders.read',
        },
        {
          path: '/order-notifications',
          label: t('nav.orderNotifications'),
          icon: Bell,
        },
      ],
    },
    {
      key: 'admin',
      label: t('nav.admin'),
      items: [
        {
          path: '/login-requests',
          label: t('nav.loginRequests'),
          icon: KeyRound,
          permission: 'login_requests.read',
        },
        {
          path: '/markets',
          label: t('nav.markets'),
          icon: MapPinned,
          permission: 'locations.read',
        },
        {
          path: '/settings',
          label: t('nav.settings'),
          icon: Settings,
          permission: 'settings.read',
        },
        {
          path: '/staff',
          label: t('access.staff'),
          icon: Users,
          permission: 'staff.read',
        },
        {
          path: '/roles',
          label: t('access.roles'),
          icon: ShieldCheck,
          permission: 'roles.read',
        },
        {
          path: '/audit-logs',
          label: t('access.resources.audit_logs'),
          icon: History,
          permission: 'audit_logs.read',
        },
      ],
    },
  ];
  // Drop sections left empty by the user's permissions, title included.
  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) => !item.permission || can(item.permission)
      ),
    }))
    .filter((section) => section.items.length > 0);
});

const handleLogout = () => {
  logout();
};
</script>
