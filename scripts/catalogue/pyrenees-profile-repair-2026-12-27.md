# Montagne des Pyrénées profile repair

The stored profile for **Montagne des Pyrénées** contained the description, habitat and anecdote of **Welsh Corgi Pembroke**, despite the correct common/scientific pair. The existing description guard exempted every tile with the same scientific name, including distinct domestic breeds.

Migration `0181_protect_species_profiles_distinct_domestic_breeds.sql` removes that exemption for shared domestic identities while retaining scientific synonyms outside domestic breeds and explicit former-name redirects. The existing profile-storage and capture-attachment guards, and identification's text validator, all call the updated function. No identification model or prompt was changed.

Data-only repair batch: `pyrenees-profile-repair-2026-12-27`. The profile and all affected captures were snapshotted before replacing the breed's description, habitat, diet and anecdote. Source for breed morphology, origin, protection work and double dewclaws: [FCI standard 137](https://www.fci.be/Nomenclature/Standards/137g02-fr.pdf). Diet wording is general canine care advice, not a claim from that breed standard. No paid AI call was used.

Verified against live data:
- All 48 captures retained their original photo and personal metadata; all 48 carry the corrected text.
- XP and level unchanged for all 47 affected accounts.
- Welsh Corgi Pembroke's profile unchanged.
- The deployed guard contains the domestic-breed protection.

Seven PGlite tests exercise the actual deployed migration and existing profile-storage trigger. A real approved capture was opened in the signed-in desktop preview: the new description and double-dewclaw anecdote were visible. Native/mobile and English translation were not exercised. Preview emitted pre-existing fetchPriority/accessibility warnings outside this change.