-- Adds the SIEM lab case to a database that was seeded before it existed.
-- Fresh databases skip this (the projects table is still empty here) and get it from the seed.
-- Runs once; deleting the project in /admin later will not bring it back.
INSERT INTO "projects" ("slug","code","title","tagline","year","kind","problem","approach","evidence","stack","links","showcase","sort_order","published")
SELECT $c$siem-lab$c$,
  lpad((coalesce(max(code::int), 0) + 1)::text, 3, '0'),
  $c$SIEM lab$c$, $c$An attack-and-detect home lab: I run the attack, then catch it in Splunk.$c$, $c$2026$c$, $c$Detection engineering · Splunk · Sysmon$c$, $c$A detection query looks right on paper. Whether it actually catches an attack, and what else it catches by mistake, only shows up in real telemetry from a real attack.$c$, $c$Three isolated VMs: Kali as the attacker, a Windows 11 endpoint with Sysmon and PowerShell Script Block Logging, and Ubuntu running Splunk Enterprise fed by Universal Forwarders. For each scenario I run the attack, rebuild it from the logs, write the detection in SPL, map it to MITRE ATT&CK, tune out false positives, and write down what the lab did and did not prove.$c$,
  $c$["SSH brute force: 152 failed logins then a success from one IP, caught by a failed-then-succeeded correlation","Encoded PowerShell: Sysmon 1, 3 and 11 tied together by ProcessGuid; Script Block Logging recovered the decoded command","HFS RCE (CVE-2024-23692) to Run-key persistence, rebuilt as a six-step timeline and proven by re-logon","Correlation rule tuned from 5 Run-key writes down to the single malicious one","Each write-up states its limits, e.g. Defender blocked the staged payload, so no full shell is claimed"]$c$::jsonb, $c$["Splunk","SPL","Sysmon","Kali Linux","Hydra","Metasploit","MITRE ATT&CK"]$c$::jsonb, $c$[{"label":"Write-ups","href":"https://github.com/dhio0/siem-lab"}]$c$::jsonb, $c$siem$c$,
  coalesce(max(sort_order), 0) + 1, true
FROM "projects"
WHERE code ~ '^[0-9]+$'
HAVING count(*) > 0
ON CONFLICT ("slug") DO NOTHING;
