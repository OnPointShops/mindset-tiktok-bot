# Fuer spaeter: dieselbe Pipeline in der Cloud. ffmpeg aus der Distribution (frei weitergebbar,
# im Gegensatz zu Kais lokalem Build mit 'nonfree'). Arbeitsdaten auf ein Volume: -v daten:/arbeit
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
ENV JK24_BASIS=/arbeit
VOLUME /arbeit
ENTRYPOINT ["python3", "jk24_social.py"]
CMD ["taeglich"]
