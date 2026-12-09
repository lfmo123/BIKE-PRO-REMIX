import fs from 'fs';
import path from 'path';
import cron from 'node-cron';
import 'dotenv/config';

// Firebase imports
import * as firebaseDb from './firebaseDb.js';
import * as mysqlDb from './mysqlDb.js';
import { readDb } from './nodeDb.js';

const backupsDir = path.resolve(process.cwd(), 'backups');

export function initBackupService(dbType) {
  try {
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true });
    }
  } catch (err) {
    console.error('[Erro Backup] Não foi possível criar diretório de backups:', err);
    return;
  }

  const performBackup = async () => {
    console.log(`Iniciando rotina de backups automáticos para banco: ${dbType}...`);
    try {
      const dateStr = new Date().toISOString().replace(/:/g, '-').split('.')[0]; 
      const localBackupPath = path.join(backupsDir, `backup_${dbType}_${dateStr}.json`);
      
      let backupData = {};
      if (dbType === 'firebase') {
        backupData = {
          vehicles: await firebaseDb.getVehicles(),
          transactions: await firebaseDb.getTransactions(),
          lostCards: await firebaseDb.getLostCards(),
          pricing: await firebaseDb.getPricing(),
        };
      } else if (dbType === 'mysql') {
        backupData = {
          vehicles: await mysqlDb.getVehicles(),
          transactions: await mysqlDb.getTransactions(),
          lostCards: await mysqlDb.getLostCards(),
          pricing: await mysqlDb.getPricing(),
        };
      } else {
        backupData = readDb();
      }

      fs.writeFileSync(localBackupPath, JSON.stringify(backupData, null, 2), 'utf-8');
      console.log(`[Backup Local] Salvo com sucesso em: ${localBackupPath}`);
      
      await uploadToGoogleDrive(localBackupPath);
    } catch (err) {
      console.error('[Erro Backup] Falha durante o processo de backup:', err);
    }
  };

  const hasRecentBackup = () => {
    try {
      const sixHoursMs = 6 * 60 * 60 * 1000;
      const now = Date.now();
      const files = fs.readdirSync(backupsDir).filter(f => f.startsWith(`backup_${dbType}_`) && f.endsWith('.json'));
      return files.some(file => {
        const stat = fs.statSync(path.join(backupsDir, file));
        return (now - stat.mtimeMs) < sixHoursMs;
      });
    } catch {
      return false;
    }
  };

  // Run after startup settle only if no recent backup exists (< 6h)
  if (!hasRecentBackup()) {
    setTimeout(() => {
      performBackup();
    }, 30000);
  } else {
    console.log('[Backup Local] Backup recente já encontrado (< 6h). Pulando leitura completa na inicialização.');
  }

  // Run every 12 hours (e.g., at 00:00 and 12:00)
  cron.schedule('0 */12 * * *', performBackup);
}

async function uploadToGoogleDrive(filePath) {
  const credentialsJson = process.env.GOOGLE_SERVICE_ACCOUNT_CREDENTIALS;
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
  
  if (!credentialsJson || !folderId) {
    console.log('[Backup Drive] Variáveis não encontradas (GOOGLE_SERVICE_ACCOUNT_CREDENTIALS ou GOOGLE_DRIVE_FOLDER_ID). Pulando envio para nuvem.');
    return;
  }
  
  try {
    const { google } = await import('googleapis');
    const credentials = JSON.parse(credentialsJson);
    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/drive.file'],
    });
    const drive = google.drive({ version: 'v3', auth });
        
    if (!fs.existsSync(filePath)) return;
    
    const fileMetadata = {
      name: path.basename(filePath),
      parents: [folderId],
    };
        
    const media = {
      mimeType: 'application/json',
      body: fs.createReadStream(filePath),
    };
    
    const file = await drive.files.create({
      resource: fileMetadata,
      media: media,
      fields: 'id',
    });
    
    console.log(`[Backup Drive] Upload feito com sucesso! File ID: ${file.data.id}`);
  } catch (err) {
    console.error('[Erro Backup Drive] Falha ao realizar upload pro Google:', err);
  }
}
