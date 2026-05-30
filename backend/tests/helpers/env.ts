process.env.NODE_ENV = 'test';
process.env.PORT = '3000';
process.env.MONGODB_URI =
  process.env.MONGODB_URI ?? 'mongodb://localhost:27017/autoservice_test?replicaSet=rs0';
process.env.REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
process.env.JWT_PRIVATE_KEY_PEM =
  process.env.JWT_PRIVATE_KEY_PEM ??
  '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQDUAScW6fD26L7N\n0sPYVl9/M4BMl/S8AX0OvOs8Og/zs9rBmUrMeUsOfY4UpUyh42qPArT+DwPhhRLm\ngwNpXkpZKMxjVk/sCct4fpucqa5Kvye3IZTmdJPBTx4Bfv41VKblrJvNOgXx8hia\nM+tXJUq0R/pMPGduz/FyRNBTT5FP6D8VNTG+uww7DuWrgiDsZ5PT4vihZiAWplsy\npmsy/OhOy2gauTUvRCiBOWj8TnwA3rcdKnHPNnVivSEXn6H/yDN7JmNEnF1l+dv7\nkIxLsAzUemnhRGbGjAHVC+nFD3E0a3CBiZuEydPUj1ch0FhgFBe8Ub4KAWp1Lxyz\nJ/F6k2e1AgMBAAECggEAYzoO46inQcl51Lf7NjxnAhBG0pKk14IS2F0P9OZwJO5f\nSxHGcqGqwaN+ZqdfkL3yV/E6aVb5yAoS6JUVebHKNqTj1PLHAYEsHL+VcePxUcba\nfdpX6O1TYrz3HFgl/ywZ2ZHKcmnf8ngPj80RL36i0nKF8jyrZLArIAKZRwUMzErb\nd6FMzuLt3Up9QEX5YzhCE5I+O4Xp2VyBqEUWCkn9fzWPMpBAggeZcifGA9b8E0cL\n+1lJdsZM6evq+l0FdEYiOYq2kV6V+WnC6LiGWQLN7koFuAIs7TYH/mKRkzWXA7br\nEGdDusBYfY+1vzKV32xXdZJ8hLsoNZAwP/C/2s/fGQKBgQDpCvQqz3KreKaSlWkQ\nFy+I4g6YFhlFTa3WzaXWWfz6mAG82ClmpYZSU95njSDZu/nt10diVK8Qb0qrLwFl\n1Gi4HJASCl0qey5nzBcFV0+ERxVXSRnDImpDWMoqZqxKYnRuBvt3h56EZ2kQEXgq\n0PFD2Czzsd0MT10fFtVGXVBV+wKBgQDo46PJuY3xSmiA7pQaUgrH5UqfW1gGzpfH\nzkDxH9bAhQmtmIdEtnDgMbfxfzovy6cd4TV+aTAu2ff8ggO0ha2lEWWpAh6wY211\n3gYtyqeuneuB2BRud3T5r+30qsI1cqfzlChSAfnK3Koyk1rBmO6orVy06zLDyz99\nUUTVLlK6DwKBgFNr3GPGxuGi2t32Jhngct+pLFg88ObiG6ydCRRmOizqZRTYvFlG\nP4MRCrg+yNeodpsxSRhmABT+Adithu6Qzru5XclXdGpUlhQJ9uOukYRkfbs1K8ey\ndh+NlTEAeARYoh0Q2su6/H+hFPbvifipuvPyWoUR0nMppcgPQGFj3fIpAoGAHDVG\nZ26kNK+wjL1ZDv8U8zVgnoCv3tMzKy5eS1Zx6ouyqmYpLDd04JLlFsk0QQnHyiS3\nGAKhpWsdUGZnEHyIlc/PonLxSKgiX/5ufSlougvCtM15XA/4CS44AkSUlWi30xcE\n8znuCZZEvy999KkTbzbgXcGHOpPpssIfNjsQJh0CgYEA4Un1h3VGUj3EM7tgmIMb\n1vL0BZ5lSKJd3IDaEpTV8bucgLZN0lTXNn6OFc20PxqlOQjltZd36WL4co/C2+BJ\n6wjxHyNkZjvMXvbOmLrIqvabBPv9IC3IIaoMsnRK83T36VFfx41/aJCBp0LK1rW7\nx+4VRuBxXMzsfL7AnxP9zyg=\n-----END PRIVATE KEY-----\n';
process.env.JWT_PUBLIC_KEY_PEM =
  process.env.JWT_PUBLIC_KEY_PEM ??
  '-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA1AEnFunw9ui+zdLD2FZf\nfzOATJf0vAF9DrzrPDoP87PawZlKzHlLDn2OFKVMoeNqjwK0/g8D4YUS5oMDaV5K\nWSjMY1ZP7AnLeH6bnKmuSr8ntyGU5nSTwU8eAX7+NVSm5aybzToF8fIYmjPrVyVK\ntEf6TDxnbs/xckTQU0+RT+g/FTUxvrsMOw7lq4Ig7GeT0+L4oWYgFqZbMqZrMvzo\nTstoGrk1L0QogTlo/E58AN63HSpxzzZ1Yr0hF5+h/8gzeyZjRJxdZfnb+5CMS7AM\n1Hpp4URmxowB1QvpxQ9xNGtwgYmbhMnT1I9XIdBYYBQXvFG+CgFqdS8csyfxepNn\ntQIDAQAB\n-----END PUBLIC KEY-----\n';
process.env.JWT_ACCESS_TTL = '900';
process.env.JWT_REFRESH_TTL = '2592000';
process.env.BCRYPT_COST = '4';
process.env.CORS_ORIGINS = 'http://localhost:5174';
process.env.STRIPE_SECRET_KEY = 'sk_test_placeholder';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_placeholder';
process.env.S3_ENDPOINT = 'http://localhost:9000';
process.env.S3_REGION = 'eu-central-1';
process.env.S3_BUCKET = 'autoservice';
process.env.S3_ACCESS_KEY = 'minio';
process.env.S3_SECRET_KEY = 'minio12345';
process.env.SMTP_HOST = 'localhost';
process.env.SMTP_PORT = '1025';
process.env.SMTP_FROM = 'no-reply@autoservice.al';
process.env.PUBLIC_API_RATE_LIMIT_PER_MIN = '60';
process.env.APP_PUBLIC_URL = 'http://localhost:5174';
