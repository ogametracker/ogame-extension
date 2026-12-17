import { CombatResultType } from '@ogame-tracker/shared/models/combat-reports/CombatResultType';
import { CombatsTranslations } from './type';
import { RecursivePartial } from '@ogame-tracker/shared/types/RecursivePartial';

export const pt_pt: RecursivePartial<CombatsTranslations> = {
    header: 'Combates',
    tabHeaders: {
        overview: 'Resumo',
        loot: 'Pilhagem',
        lostShips: 'Naves Perdidas',
        subHeaders: {
            againstPlayers: 'Contra Jogadoress',
            onExpeditions: 'Em Expedições',
            onAnomalies: 'Em Anomalias',

            amount: 'Quantidade',
            resources: 'Unidades de Recursos',
        },
    },
    combats: 'Combates',
    shipsLost: 'Naves Perdidas',
    combatResults: {
        [CombatResultType.won]: 'Vitórias',
        [CombatResultType.lost]: 'Derrotas',
        [CombatResultType.draw]: 'Empates',
    },
};
