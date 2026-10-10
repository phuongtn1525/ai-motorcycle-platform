import sys; sys.path.insert(0, "scripts")
from db import get_admin_client
try:
    print(get_admin_client().table("models").select("id").limit(1).execute().data)
except Exception as e:
    print("LOI:", repr(e))