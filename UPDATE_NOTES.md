# Medical CV Builder update

Added to the doctor CV form and output:
- Additional Degree(s) field (examples: MD, MS, DNB, DM, MCh)
- Doctor photo upload with client-side resizing/compression
- Clinical/procedural skills rows with proficiency: Independently handled, Assisted, Not handled
- Photo, degrees and skill matrix in the live CV preview and generated PDF

The added fields are stored inside the existing `qualification_details._cv` JSON object. No database migration is required and existing Neon PostgreSQL candidate records remain intact.

Deploy: replace/update the repository files with this ZIP, then commit and push. Render will redeploy. Ensure the backend and frontend deploy from the same commit.
