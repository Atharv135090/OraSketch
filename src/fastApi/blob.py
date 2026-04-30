import os
from dotenv import load_dotenv
from azure.storage.blob import BlobServiceClient

load_dotenv()

service = BlobServiceClient.from_connection_string(
    os.getenv("AZURE_STORAGE_CONNECTION_STRING")
)

MASKED_CONTAINER = os.getenv("AZURE_STORAGE_MASKED_CONTAINER_NAME")
UNMASKED_CONTAINER = os.getenv("AZURE_STORAGE_UNMASKED_CONTAINER_NAME")

def print_container_blobs(container_name: str):
    container_client = service.get_container_client(container_name)

    print(f"\nContainer: {container_name}")
    blobs = list(container_client.list_blobs())

    if not blobs:
        print("  No blobs found")
        return

    for blob in blobs:
        blob_client = container_client.get_blob_client(blob.name)
        print(f"  {blob.name}")
        print(f"  {blob_client.url}")


print_container_blobs(UNMASKED_CONTAINER)
print_container_blobs(MASKED_CONTAINER)
