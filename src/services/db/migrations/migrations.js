// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import journal from './meta/_journal.json';
import m0000 from './0000_init.sql';
import m0001 from './0001_debit_and_accounts.sql';
import m0002 from './0002_logins.sql';
import m0003 from './0003_card_extras.sql';
import m0004 from './0004_bundles_and_renewals.sql';
import m0005 from './0005_tidy_dismissals.sql';
import m0006 from './0006_family_profiles.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005,
m0006
    }
  }
  