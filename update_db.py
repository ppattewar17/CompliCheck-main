import sqlite3
conn = sqlite3.connect('CompliCheck.db')
cur = conn.cursor()
columns = [
    ('fssai_license', 'VARCHAR'),
    ('ingredients_list', 'VARCHAR'),
    ('bis_certification', 'VARCHAR'),
    ('warnings_or_instructions', 'VARCHAR')
]
for col, col_type in columns:
    try:
        cur.execute(f"ALTER TABLE extracted_fields ADD COLUMN {col} {col_type}")
        print(f"Added {col}")
    except Exception as e:
        print(f"Failed {col}: {e}")
conn.commit()
conn.close()
print('Done!')
