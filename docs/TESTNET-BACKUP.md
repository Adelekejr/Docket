# Testnet backup list

Every contract ID, wasm hash and transaction hash that Docket's docs and pages show, checked against Stellar Testnet on 15 Dec 2026 (latest ledger 6262785). If Testnet is reset, this file and the screenshots below are the record of what existed. Explorer: `https://stellar.expert/explorer/testnet/tx/<hash>`. Horizon: `https://horizon-testnet.stellar.org/transactions/<hash>`.

How it was checked: each transaction hash was fetched from Horizon (it exists and `successful` is true); each contract ID's code was fetched with `stellar contract fetch` and hashed; each wasm hash was fetched with `stellar contract fetch --wasm-hash`. `npm run check-proof` also checks that every transaction in `deployments/proof.json` and `deployments/aging.json` touched the contract it is listed under (25 of 25).

## Wasm

| Wasm hash | What | Checked |
|---|---|---|
| `e8faa05cb5d257f3ea939d7701f72aeb75f3f9570b0c1693696ebfb8f381f371` | The Docket contract (current) | on chain |
| `9eb307323c1a098e26816255da413fcad981ddd77df7f638892c8fb6cb01a6ec` | Phase 1 minimal build | on chain |

## Contracts

| Contract | What | Runs wasm |
|---|---|---|
| `CAU577DGR6ZQHFZEGKMOQWKDIROWYEU7HAO7MAH5KKONCJSKLTP5SJWF` | Demo contract (aging invoices for the Expired path) | e8faa05c… |
| `CBG65R3MR6RYN243CG43YYMD5763VYSK45PTHVTI3GWYDHVYXVZHKR5Q` | Real W-address payment, Booked by merchant (live Inspector on /proof) | e8faa05c… |
| `CDYZY23F42KNNXSR3U3HAOLJ7CQ3OY7Z5XJ5HGCSJ7TBKFZ34CIBLTOV` | Phase 1 minimal contract | 9eb30732… |
| `CBB6RE3RL6EQMXCC5VUIIVMP6TVXWX7GUJN2LTWKZAXRXUPMVIRXRX6C` | Not ours: third-party contract used for the archived-entry test | 16950385… |
| `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C` | Phase 1 full contract | e8faa05c… |
| `CAHD3WYVP24FUNAOLMBLJ2333COBIT2ZE6JFQZDNE2N5B7RTFR7QYGP4` | Early spikes | e8faa05c… |
| `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` | End-to-end run (npm run e2e) | e8faa05c… |
| `CASBD4GK6EDXIQ4WLBH4ATJ2LRRUUZTTNLF6B42KI23LR4EL77AJL3HE` | Deployed from the app by Freighter (browser check) | e8faa05c… |
| `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` | Native XLM token contract (built-in, not ours) | built-in |
| `CAHSXADZ542JYH4Q2RIM7BD42ZZJHSUWTBQBEEG2OEGSCTB7CBHR6UFP` | Browser and wallet checks | e8faa05c… |
| `CBJACOQD62CQ73AMMFV6BEFJ6CIA3PDWYBRZMNNF5JUTTMP6HP5J7VOV` | Browser and wallet checks (Judge Mode smoke test) | e8faa05c… |


## Expiry (TTL)

Contract data on Stellar expires unless its TTL is extended. On 15 Dec 2026 every contract instance, invoice record, bookings list and booked-event marker above, and both wasm entries, were extended by 3,110,399 ledgers (the network maximum, about 180 days) from a throwaway source account. Anyone may extend a TTL; it changes no data. The contract's own calls only extend a record when it has fewer than 432,000 ledgers left, so they never shorten these.

The demo contract's INV-0001 was left alone until the scheduled aging finish had run (Fri 18 Dec 2026, 07:40 UTC), then extended the same way (tx `ff97cd37…`).

Dates below assume about 5 seconds per ledger from ledger 6263098 (15 Dec 2026).

| Contract or wasm | Record | Live until ledger | About |
|---|---|---|---|
| `CAU577DGR6ZQHFZEGKMOQWKDIROWYEU7HAO7MAH5KKONCJSKLTP5SJWF` | instance | 9,373,171 | 2027-06-13 |
| `CAU577DGR6ZQHFZEGKMOQWKDIROWYEU7HAO7MAH5KKONCJSKLTP5SJWF` | Invoice(1) | 9,421,607 | 2027-06-16 (extended 18 Dec 2026) |
| `CAU577DGR6ZQHFZEGKMOQWKDIROWYEU7HAO7MAH5KKONCJSKLTP5SJWF` | Invoice(2) | 9,373,492 | 2027-06-13 |
| `CAU577DGR6ZQHFZEGKMOQWKDIROWYEU7HAO7MAH5KKONCJSKLTP5SJWF` | Bookings(2) | 9,373,492 | 2027-06-13 |
| `CBG65R3MR6RYN243CG43YYMD5763VYSK45PTHVTI3GWYDHVYXVZHKR5Q` | instance | 9,373,477 | 2027-06-13 |
| `CBG65R3MR6RYN243CG43YYMD5763VYSK45PTHVTI3GWYDHVYXVZHKR5Q` | Invoice(1) | 9,373,474 | 2027-06-13 |
| `CBG65R3MR6RYN243CG43YYMD5763VYSK45PTHVTI3GWYDHVYXVZHKR5Q` | Bookings(1) | 9,373,474 | 2027-06-13 |
| `CBG65R3MR6RYN243CG43YYMD5763VYSK45PTHVTI3GWYDHVYXVZHKR5Q` | Seen(d058bb5d,0) | 9,373,474 | 2027-06-13 |
| `CDYZY23F42KNNXSR3U3HAOLJ7CQ3OY7Z5XJ5HGCSJ7TBKFZ34CIBLTOV` | instance | 9,373,479 | 2027-06-13 |
| `CDYZY23F42KNNXSR3U3HAOLJ7CQ3OY7Z5XJ5HGCSJ7TBKFZ34CIBLTOV` | Invoice(1) | 9,373,478 | 2027-06-13 |
| `CDYZY23F42KNNXSR3U3HAOLJ7CQ3OY7Z5XJ5HGCSJ7TBKFZ34CIBLTOV` | Bookings(1) | 9,373,478 | 2027-06-13 |
| `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C` | instance | 9,373,481 | 2027-06-13 |
| `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C` | Invoice(1) | 9,373,480 | 2027-06-13 |
| `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C` | Bookings(1) | 9,373,480 | 2027-06-13 |
| `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C` | Invoice(2) | 9,373,480 | 2027-06-13 |
| `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C` | Bookings(2) | 9,373,480 | 2027-06-13 |
| `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C` | Seen(6bf4c164,0) | 9,373,480 | 2027-06-13 |
| `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C` | Invoice(3) | 9,373,480 | 2027-06-13 |
| `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C` | Bookings(3) | 9,373,480 | 2027-06-13 |
| `CC43JTDOZAB767SG7ODIT2BHEGZ2XVRYJPK43QQ3T27R5MPPTU5DEG4C` | Seen(5fde913e,0) | 9,373,480 | 2027-06-13 |
| `CAHD3WYVP24FUNAOLMBLJ2333COBIT2ZE6JFQZDNE2N5B7RTFR7QYGP4` | instance | 9,373,483 | 2027-06-13 |
| `CAHD3WYVP24FUNAOLMBLJ2333COBIT2ZE6JFQZDNE2N5B7RTFR7QYGP4` | Invoice(1) | 9,373,482 | 2027-06-13 |
| `CAHD3WYVP24FUNAOLMBLJ2333COBIT2ZE6JFQZDNE2N5B7RTFR7QYGP4` | Bookings(1) | 9,373,482 | 2027-06-13 |
| `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` | instance | 9,373,485 | 2027-06-13 |
| `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` | Invoice(1) | 9,373,484 | 2027-06-13 |
| `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` | Bookings(1) | 9,373,484 | 2027-06-13 |
| `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` | Invoice(2) | 9,373,484 | 2027-06-13 |
| `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` | Bookings(2) | 9,373,484 | 2027-06-13 |
| `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` | Seen(07c70a0a,0) | 9,373,484 | 2027-06-13 |
| `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` | Invoice(3) | 9,373,484 | 2027-06-13 |
| `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` | Bookings(3) | 9,373,484 | 2027-06-13 |
| `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` | Invoice(4) | 9,373,484 | 2027-06-13 |
| `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` | Bookings(4) | 9,373,484 | 2027-06-13 |
| `CCJUGCFUGETTKGBIBNGQ45GDXQEC5YZFGLWZN6RB3RXTSWKDWPBDQFQH` | Invoice(5) | 9,373,484 | 2027-06-13 |
| `CASBD4GK6EDXIQ4WLBH4ATJ2LRRUUZTTNLF6B42KI23LR4EL77AJL3HE` | instance | 9,373,487 | 2027-06-13 |
| `CASBD4GK6EDXIQ4WLBH4ATJ2LRRUUZTTNLF6B42KI23LR4EL77AJL3HE` | Invoice(1) | 9,373,486 | 2027-06-13 |
| `CAHSXADZ542JYH4Q2RIM7BD42ZZJHSUWTBQBEEG2OEGSCTB7CBHR6UFP` | instance | 9,373,489 | 2027-06-13 |
| `CAHSXADZ542JYH4Q2RIM7BD42ZZJHSUWTBQBEEG2OEGSCTB7CBHR6UFP` | Invoice(1) | 9,373,488 | 2027-06-13 |
| `CAHSXADZ542JYH4Q2RIM7BD42ZZJHSUWTBQBEEG2OEGSCTB7CBHR6UFP` | Bookings(1) | 9,373,488 | 2027-06-13 |
| `CBJACOQD62CQ73AMMFV6BEFJ6CIA3PDWYBRZMNNF5JUTTMP6HP5J7VOV` | instance | 9,373,491 | 2027-06-13 |
| `CBJACOQD62CQ73AMMFV6BEFJ6CIA3PDWYBRZMNNF5JUTTMP6HP5J7VOV` | Invoice(1) | 9,373,490 | 2027-06-13 |
| `CBJACOQD62CQ73AMMFV6BEFJ6CIA3PDWYBRZMNNF5JUTTMP6HP5J7VOV` | Bookings(1) | 9,373,490 | 2027-06-13 |
| `e8faa05cb5d257f3ea939d7701f72aeb75f3f9570b0c1693696ebfb8f381f371` | code | 9,373,173 | 2027-06-13 |
| `9eb307323c1a098e26816255da413fcad981ddd77df7f638892c8fb6cb01a6ec` | code | 9,373,493 | 2027-06-13 |

Extend transactions (all checked on Horizon: successful):

| Transaction | Extends |
|---|---|
| `0ee54670dcfa1e1740730b0425c03278b7e01fbcdf6f400acdd2f0eafa779141` | CAU577DG… instance |
| `ff97cd3787f8cacd6d428049a89dd25efc8d0b0ed226d8e05418e539fade59c4` | CAU577DG… INV-0001 (18 Dec 2026, after the aging finish) |
| `de678b00fff74c260b7f90204139771ff32ce001c8d47c1b827ccf217d0014fd` | wasm e8faa05c… |
| `3400fb481b10b11d10e61e417979425858c62d6c012251dd62eddcc282778762` | CBG65R3M… instance |
| `f0986eb0c602511c2782e26b7c3aa3abfc990a10dd7193d911620d9430b68ec3` | CDYZY23F… records |
| `d60a5ef15c7aca50470c3082787ec6880dfe1de1b379fb76ca1d32da775a5d41` | CDYZY23F… instance |
| `ff889c730c13f399aff305b93cec9a078b97645bee39c7d5318c0fe1aa8ebf4e` | CC43JTDO… records |
| `ecf3e10a0263178a9e8e45c1b42ef34e80bde8e24dca074a720c883a46ef9ae5` | CC43JTDO… instance |
| `f8e02fce0a96e8535e1618ebe02a9c53dda8f71bb697a33194b122fc626ba069` | CAHD3WYV… records |
| `96d64b629b8a86f5e53e0ae3ec21078fd65a7e68eafb44000cc20afac9b615d0` | CAHD3WYV… instance |
| `7a44e7036395139f3ff1f0a2929e133afa14cf876d7f1c237a7cdd16f195f549` | CCJUGCFU… records |
| `a67212c878d60409fa924e241b4802d861ed09f674a27dbcb1e0a9646d0a79e5` | CCJUGCFU… instance |
| `cfcdb5dd80eb636c6287880b58379d861b7e7d6167f106dd7be986032e4a55f8` | CASBD4GK… records |
| `2e2dc952930b907217c75d85af8545d8d148898e7aebf485d5fd730cdabb6536` | CASBD4GK… instance |
| `bcd9b13a442df13f2143322b8abcc7f2c28a1580a3eedfa3a4cdfdab397991d7` | CAHSXADZ… records |
| `31e3ca57f5c01a17cb71e9988a546fe71e03b16d9250268b9f6bd84b9ea57d38` | CAHSXADZ… instance |
| `0faf8f7efe9eae8953882b6d205bae0f4cf5ae8696ff84b12b4be191d99650fa` | CBJACOQD… records |
| `49297d78814e151fa6b2a8fd86545f33d85dddec124e3e50a93a2c1361b6a801` | CBJACOQD… instance |
| `b88fa4f857ab7e278d87b0b3986ba39a2968e3205c9beb9756e65f107456bf3e` | CAU577DG… records |
| `3704729e709bdbbccb620c3802877c6bae23fd1131e2018d3b1bbafdab7554f6` | wasm 9eb30732… |
| `3362f21bd5f6740c595b6c0608fbeccd7b31599485a53a92c43a4df013058d94` | CBG65R3M… records |

## Transactions

| Transaction | Ledger | Closed (UTC) | What | Shown in |
|---|---|---|---|---|
| `249cee7fbb2041d6252c4059719518ad5cce2ec8d6752b220da39bb1137417a8` | 6253649 | 2026-12-14 23:44:58 | Deploy CDYZY23F… (earlier build) | PROGRESS.md, deployments/testnet.json |
| `d4acf1c2ea47408cfd944d1d922e39097070d7a9acac433fbbe8ba9d835e2e9f` | 6253652 | 2026-12-14 23:45:13 | Phase 1 minimal contract: CLI smoke, create | PROGRESS.md |
| `bf262d27c73f1832b518f82c114b1346e038b005a4fc4656ab015ec7947702aa` | 6253653 | 2026-12-14 23:45:18 | Phase 1 minimal contract: CLI smoke, pay | PROGRESS.md |
| `b29e37e0a8a75817bb423e381eb30d17101eadf0335a325adae265ddca1043e2` | 6253656 | 2026-12-14 23:45:33 | Phase 1 CAP-84 re-check: 1 XLM transfer to a W address (id 2) | PROGRESS.md |
| `7d00ebaaf12e2a54c89e82dcda2648500df88de9918b1a87d05758f64d2f8fc4` | 6253685 | 2026-12-14 23:47:58 | Phase 1 archived-entry test: restore the third-party instance | PROGRESS.md |
| `b55d7bfca021cf69cad56a488f5b064804c1621f044bdeab659b6ea0f1b7136a` | 6253810 | 2026-12-14 23:58:23 | Demo contract: Install the Docket wasm | PROGRESS.md, deployments/testnet.json, deployments/proof.json |
| `c09e42127f1f2a97f7e4f3f39b6286373d1e06a1138304a94618e01fda3398f0` | 6253812 | 2026-12-14 23:58:33 | Deploy CC43JTDO… (earlier build) | PROGRESS.md, deployments/testnet.json |
| `3f3adc290de3dbe0bbae0d08c911344b04840738e6498fcfa3c10de71eca4f89` | 6253815 | 2026-12-14 23:58:48 | Phase 1 full contract: INV 1 create | PROGRESS.md |
| `651d8e4f6cb80e88efcb789caf0a6b913a9a9e594fe757e4081e73c2043a9a0e` | 6253816 | 2026-12-14 23:58:53 | Phase 1 full contract: INV 1 pay | PROGRESS.md |
| `f8a83fbfb457d6dde58e787def93837084dbb3009389ab8c8d17ef09075cbbd9` | 6253817 | 2026-12-14 23:58:58 | Phase 1 full contract: INV 1 withdraw | PROGRESS.md |
| `2876f88ec50cac31a37b6a118393b2035d8ff81d0ac7b1167cd1d6f95f8db846` | 6253818 | 2026-12-14 23:59:03 | Phase 1 full contract: INV 2 create | PROGRESS.md |
| `6bf4c16414f2f6cb8289ac49df627ba1d77eb718ab4db6ee84b2b8dad90cf3db` | 6253820 | 2026-12-14 23:59:13 | Phase 2 spike: transfer to a W address | PROGRESS.md |
| `65054a0a390db6f384d8bcc540d26193950e395919960a1b107fc29be50ab6e5` | 6253823 | 2026-12-14 23:59:28 | Phase 2 spike: book | PROGRESS.md |
| `cf52a74a75cbf9c9886994779a09b0d62fb3f06b3dc145cee61bceeb07a70d46` | 6253824 | 2026-12-14 23:59:33 | Phase 1 full contract: extend_ttl(1) | PROGRESS.md |
| `e6c179beeaeda8e73268337fe960116ecdda467bd52f586473eda0c76e97b4bb` | 6258979 | 2026-12-15 07:09:08 | Demo contract: Deploy the demo instance | PROGRESS.md, deployments/testnet.json, deployments/proof.json |
| `5fde913e3c287a78fd8fabbbe21d811a9a5b0cdf0cb1d0b82a720007428fca04` | 6259046 | 2026-12-15 07:14:43 | Early spikes: SDK transfer to a W address (muxed id 3) | PROGRESS.md, deployments/proof.json |
| `79e21d2677f2ad92ee83f9b00d2222bed6cdcb73946a3149f3076802b4e6d707` | 6259047 | 2026-12-15 07:14:48 | Early spikes: pay signed by a throwaway key | PROGRESS.md, deployments/proof.json |
| `473e62d6c87a7fc9e5fabe11cb2919f88431442b9eb5537de9613a547ba5f8dc` | 6259156 | 2026-12-15 07:23:53 | Aging (Expired path): create_invoice (unbooked W payment) | deployments/aging.json |
| `2a8b4af77007e8353456f63cff2e4e6ad4c102702bbd0e39e624cd30b685fe6a` | 6259157 | 2026-12-15 07:23:58 | Aging (Expired path): create_invoice (short payment) | deployments/aging.json |
| `82406548a56d7a79fd78895aa1f600ef7a3351a040e97ad9fcb2a052943ec618` | 6259158 | 2026-12-15 07:24:03 | Aging (Expired path): SAC transfer to W address, on time, not booked | PROGRESS.md, deployments/aging.json |
| `6c3cc5c982ff4744b95def7336d450816bf0f25e646186f36877971d6fce3802` | 6259159 | 2026-12-15 07:24:08 | Aging (Expired path): pay (short) | PROGRESS.md, deployments/aging.json |
| `9a5fc431b958efb62b13cd1132f0af5eb157e202ad96146c6a7ba3ee9010fa74` | 6259176 | 2026-12-15 07:25:33 | Early spikes: Deploy from the wasm hash (createCustomContract) | PROGRESS.md, deployments/proof.json |
| `5db309ca76f8987f1eafeb771dd127eef0e87632457a4ba494502a4302f35cd0` | 6259264 | 2026-12-15 07:32:53 | End-to-end run: Deploy the instance | PROGRESS.md, deployments/proof.json |
| `9041f7497196ae5c1813a8b55d11c620c90831ddce71b2d0dacf169432f434b9` | 6259266 | 2026-12-15 07:33:03 | End-to-end run: pay 25 XLM: Paid, Recorded by contract | PROGRESS.md, deployments/proof.json |
| `169bfcf684c8c6d375cf1cf634b540f19e27463da9c4aac827f83868dcc03f71` | 6259267 | 2026-12-15 07:33:08 | End-to-end run: withdraw: Settled | PROGRESS.md, deployments/proof.json |
| `07c70a0a494691b8b7b5f89bb26f3850fb6e3a8f9cdcbe0646ac8821c6f5ba01` | 6259269 | 2026-12-15 07:33:18 | End-to-end run: Transfer to a W address, later booked: Paid | PROGRESS.md, deployments/proof.json |
| `de0b4e268c955d07cb4da8620c2d97ad7edc090edb420867fd02bd2205b252d2` | 6259272 | 2026-12-15 07:33:33 | End-to-end run: pay 13 XLM on a 10 XLM invoice: Overpaid | PROGRESS.md, deployments/proof.json |
| `986a0e3389441eed61e142f9daaacce71ff42d5e6ef1990c1b4d04a3aaa819f2` | 6259273 | 2026-12-15 07:33:38 | End-to-end run: refund_surplus: 3 XLM back to the payer, Paid | PROGRESS.md, deployments/proof.json |
| `9932f02dfecf988b82f87d0130a4bfd7a56fb2d822e72a7637f69f4f5205dfd6` | 6259275 | 2026-12-15 07:33:48 | End-to-end run: pay 5 XLM on an 8 XLM invoice: accidental short payment | PROGRESS.md, deployments/proof.json |
| `a0a6d48c41c038d8e815de9c4653971dcce204fc78e4a69dce5f290e37a952a3` | 6259276 | 2026-12-15 07:33:53 | End-to-end run: Stray: transfer to the plain contract address (no invoice id) | PROGRESS.md, deployments/proof.json |
| `21eb4ffd57f31e78d54e60f445575a5104b736b31a67169a060f95d48463fa15` | 6259282 | 2026-12-15 07:34:23 | End-to-end run: Stray: transfer to a W address after the due date | PROGRESS.md, deployments/proof.json |
| `cbc0bc74e85dee32897beb9b1a768f38c50cd206b544e6b87f2b08345e2d616e` | 6259283 | 2026-12-15 07:34:28 | End-to-end run: return_stray: both strays sent back | PROGRESS.md, deployments/proof.json |
| `05a758a87ebfc38256f3e19cdd5dfe6b40a87105c1ebf9bc09e6477c5e9ca6b2` | 6259297 | 2026-12-15 07:35:38 | W-address payment, Booked by merchant: Deploy the instance | PROGRESS.md, deployments/proof.json |
| `20a0a5c6a00f03604ed641f7db2396fe72235bbc6a6fb1e3e83c5b24e43c6857` | 6259298 | 2026-12-15 07:35:43 | W-address payment, Booked by merchant: Create INV-0001, Northwind Print, 4 XLM | PROGRESS.md, deployments/proof.json |
| `d058bb5dd7b8dc91efc82018fd222f4cc13ed4df71444ea1a8e223eda594a2ed` | 6259302 | 2026-12-15 07:36:03 | W-address payment, Booked by merchant: Transfer 4 XLM to the W address (muxed id 1) | README.md, PROGRESS.md, deployments/proof.json |
| `368f29f1cb62c43fdb3a13598fc8457ae40b732a9df1f2f37ac8b2e6c3509826` | 6259303 | 2026-12-15 07:36:08 | W-address payment, Booked by merchant: Keeper books it: Paid, Booked by merchant | README.md, PROGRESS.md, deployments/proof.json |
| `f9c5822320c26abfbccb978e37baeb8367a1966823dcca00a66b0f6bf3ed0ea8` | 6260124 | 2026-12-15 08:44:33 | Browser and wallet checks: Judge Mode smoke test: Testnet 1-Click pay, Recorded by contract | PROGRESS.md, deployments/proof.json |
| `4a08af73d355ed8b674ba3d5850db9951617860f1010d8a9633eab0c779cd58a` | 6261333 | 2026-12-15 10:25:18 | Browser and wallet checks: Freighter signs pay on the pay page: Recorded by contract | PROGRESS.md, deployments/proof.json |
| `0ee54670dcfa1e1740730b0425c03278b7e01fbcdf6f400acdd2f0eafa779141` | 6262772 | 2026-12-15 12:25:13 | Extend the demo instance TTL | this file |
| `de678b00fff74c260b7f90204139771ff32ce001c8d47c1b827ccf217d0014fd` | 6262774 | 2026-12-15 12:25:23 | Extend the Docket wasm TTL | this file |
| `2454ff12c504069d94dc395acd300fb51a99980bbc898d7b7984d68faf4f7418` | 6311199 | 2026-12-18 07:40:50 | Aging (Expired path): expire (unbooked W payment) | deployments/aging.json |
| `e15d2bcd165fe30f58082b52357244bfe5858e54d50b677f30561785c095bc67` | 6311200 | 2026-12-18 07:40:55 | Aging (Expired path): expire (short payment) | deployments/aging.json |
| `f32b12a025d9684697e3ce56e22affa66de781c991d879754131a9329ac078b0` | 6311201 | 2026-12-18 07:41:00 | Aging (Expired path): return_stray to the payer | deployments/aging.json |
| `9730ed99779e0702fd4d26d985432647543edf842076a1fb86b47fd2f9a354a4` | 6311202 | 2026-12-18 07:41:05 | Aging (Expired path): refund_paid (short payment) | deployments/aging.json |

All 44 transactions exist on Testnet and succeeded (the last four, from the aging finish, checked on 18 Dec 2026).

## Screenshots

The pages that show these, captured from the local app on 15 Dec 2026:

- `/proof` at 390: [screens/phase-5/proof-390.png](screens/phase-5/proof-390.png)
- `/proof` at 820: [screens/phase-5/proof-820.png](screens/phase-5/proof-820.png)
- `/proof` at 1440: [screens/phase-5/proof-1440.png](screens/phase-5/proof-1440.png)
- `/proof` at 1920: [screens/phase-5/proof-1920.png](screens/phase-5/proof-1920.png)
- `/judge` at 390: [screens/phase-5/judge-390.png](screens/phase-5/judge-390.png)
- `/judge` at 820: [screens/phase-5/judge-820.png](screens/phase-5/judge-820.png)
- `/judge` at 1440: [screens/phase-5/judge-1440.png](screens/phase-5/judge-1440.png)
- `/judge` at 1920: [screens/phase-5/judge-1920.png](screens/phase-5/judge-1920.png)
- A live walkthrough run with its hashes: [screens/phase-4/judge-run-1440.png](screens/phase-4/judge-run-1440.png), [screens/phase-4/judge-run-390.png](screens/phase-4/judge-run-390.png)
