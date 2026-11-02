#!/bin/sh
# Cria o bucket "showcase" com leitura pública e CORS para upload direto pelo
# navegador (URLs pré-assinadas). Idempotente.
set -e
S3="aws --endpoint-url http://storage:9000 s3api"

until $S3 list-buckets >/dev/null 2>&1; do
  echo "aguardando storage..."
  sleep 1
done

$S3 head-bucket --bucket showcase 2>/dev/null || $S3 create-bucket --bucket showcase

$S3 put-bucket-policy --bucket showcase --policy '{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": "*",
    "Action": ["s3:GetObject"],
    "Resource": ["arn:aws:s3:::showcase/*"]
  }]
}'

$S3 put-bucket-cors --bucket showcase --cors-configuration '{
  "CORSRules": [{
    "AllowedOrigins": ["http://localhost:4200", "http://localhost:4300"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3000
  }]
}'

echo "bucket showcase pronto"
