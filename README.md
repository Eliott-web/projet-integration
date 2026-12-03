# projet-integration

## Tests

```bash
npm run test:unit       # tests unitaires + couverture
npm run test:integration # tests HTTP d'intégration
npm run test:e2e         # parcours navigateur avec Playwright
npm run test:physical    # tests logiciels de la couche Raspberry Pi
```

Les tests physiques sur matériel (alimementation, moteurs, capteurs, servos et pompe)
doivent être exécutés sur le Raspberry Pi avec les entrées/sorties branchées.
Ils ne sont pas remplacés par les mocks utilisés dans les tests unitaires.