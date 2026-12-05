import type { StatsRouteConfig } from '@stats/router/config';

export default {
    meta: {
        color: '#8e44ad',
    },
    redirect: { name: 'anomalies/balance' },
} satisfies StatsRouteConfig;
