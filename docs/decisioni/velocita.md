# Prestazioni e leggerezza

Scegliere dipendenze leggere, caricare progressivamente i dati, usare indici e spostare le operazioni intensive fuori dal thread grafico. La ricerca testuale attuale scorre i record in ordine di data.

## Obiettivi da misurare

| Misura | Obiettivo |
| --- | --- |
| Avvio desktop a freddo | < 1 s |
| Apertura plugin leggero | < 100 ms |
| Salvataggio locale | < 50 ms |
| Ricerca su 10.000 ricordi | < 100 ms |
| Fluidità | 60 fps |
| RAM desktop a riposo | < 100 MB |

Prima di dichiarare raggiunti gli obiettivi occorre fissare dispositivi di riferimento, sistema operativo, versione WebView e dataset, quindi misurare build di produzione.
