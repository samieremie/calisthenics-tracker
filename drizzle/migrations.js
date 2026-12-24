// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import journal from './meta/_journal.json';
import m0000 from './0000_slim_shatterstar.sql';
import m0001 from './0001_nosy_red_hulk.sql';
import m0002 from './0002_ambiguous_bruce_banner.sql';
import m0003 from './0003_amusing_paibok.sql';

export default {
  journal,
  migrations: {
    m0000,
    m0001,
    m0002,
    m0003,
  },
};
