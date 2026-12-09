import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

let pool;

export let isDbConnected = false;
export let dbConnectionError = "Não conectado.";

function getPool() {
  if (pool) return pool;
  
  if (!process.env.DB_HOST || !process.env.DB_PASSWORD) {
     throw new Error("Credenciais do banco de dados (DB_HOST, DB_PASSWORD) não estão configuradas. Configure-as no painel de Segredos/Settings.");
  }
  
  pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'estacionamento',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });
  return pool;
}

export async function initMySQL() {
  // Create tables if they don't exist
  const createVehiclesQuery = `
    CREATE TABLE IF NOT EXISTS vehicles (
      id VARCHAR(50) PRIMARY KEY,
      type VARCHAR(50) NOT NULL,
      identifier VARCHAR(255) NOT NULL,
      ownerName VARCHAR(255) NOT NULL,
      cardNumber VARCHAR(50) NOT NULL,
      checkInTime BIGINT NOT NULL,
      checkOutTime BIGINT,
      status VARCHAR(50) NOT NULL,
      price DECIMAL(10, 2),
      paymentMethod VARCHAR(50),
      cardLost BOOLEAN DEFAULT FALSE,
      lostCardName VARCHAR(255),
      lostCardPhone VARCHAR(50)
    )
  `;

  const createPricingQuery = `
    CREATE TABLE IF NOT EXISTS pricing (
      vehicle_type VARCHAR(50) PRIMARY KEY,
      rate DECIMAL(10, 2) NOT NULL
    )
  `;

  const createLostCardsQuery = `
    CREATE TABLE IF NOT EXISTS lost_cards (
      card_number VARCHAR(50) PRIMARY KEY,
      name VARCHAR(255),
      phone VARCHAR(50)
    )
  `;

  const createTransactionsQuery = `
    CREATE TABLE IF NOT EXISTS transactions (
      id VARCHAR(50) PRIMARY KEY,
      description VARCHAR(255) NOT NULL,
      amount DECIMAL(10, 2) NOT NULL,
      date BIGINT NOT NULL,
      type VARCHAR(50) NOT NULL
    )
  `;

  const createCustomerCardsQuery = `
    CREATE TABLE IF NOT EXISTS customer_cards (
      id VARCHAR(50) PRIMARY KEY,
      cardNumber VARCHAR(50) NOT NULL,
      ownerName VARCHAR(255) NOT NULL,
      phone VARCHAR(50),
      type VARCHAR(50) NOT NULL,
      balance DECIMAL(10, 2) DEFAULT 0
    )
  `;

  const createShiftsQuery = `
    CREATE TABLE IF NOT EXISTS shifts (
      id VARCHAR(50) PRIMARY KEY,
      operatorName VARCHAR(255) NOT NULL,
      startTime BIGINT NOT NULL,
      endTime BIGINT,
      initialChange DECIMAL(10, 2) NOT NULL,
      finalChange DECIMAL(10, 2),
      status VARCHAR(50) NOT NULL,
      summary JSON
    )
  `;

  try {
    const currentPool = getPool();
    await currentPool.query('SELECT 1'); // Testa a conexão primeiro
    await currentPool.query(createVehiclesQuery);
    await currentPool.query(createPricingQuery);
    await currentPool.query(createLostCardsQuery);
    await currentPool.query(createTransactionsQuery);
    await currentPool.query(createCustomerCardsQuery);
    await currentPool.query(createShiftsQuery);
    
    const createOperatorsQuery = `
      CREATE TABLE IF NOT EXISTS operators (
        id VARCHAR(50) PRIMARY KEY,
        name VARCHAR(255) NOT NULL
      )
    `;
    await currentPool.query(createOperatorsQuery);

    const createSpotRentalsQuery = `
      CREATE TABLE IF NOT EXISTS spot_rentals (
        id VARCHAR(50) PRIMARY KEY,
        ownerName VARCHAR(255) NOT NULL,
        phone VARCHAR(50),
        vehicleType VARCHAR(50) NOT NULL,
        vehicleIdentifier VARCHAR(255),
        mode VARCHAR(20) NOT NULL,
        spotNumber VARCHAR(50),
        startDate VARCHAR(20) NOT NULL,
        endDate VARCHAR(20) NOT NULL,
        price DECIMAL(10, 2) NOT NULL DEFAULT 0,
        paymentMethod VARCHAR(30) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        notes TEXT,
        createdAt BIGINT NOT NULL,
        operatorName VARCHAR(255)
      )
    `;
    await currentPool.query(createSpotRentalsQuery);
    
    // Inserir preços padrão se a tabela estiver vazia
    const [rows] = await currentPool.query('SELECT COUNT(*) as count FROM pricing');
    if (rows[0].count === 0) {
      await currentPool.query('INSERT INTO pricing (vehicle_type, rate) VALUES ("car", 60), ("motorcycle", 30), ("bicycle", 15)');
    }
    
    // Migration: add lostCardFee se não existir
    try {
      const [pricingRows] = await currentPool.query('SELECT COUNT(*) as count FROM pricing WHERE vehicle_type = "lostCardFee"');
      if (pricingRows[0].count === 0) {
        await currentPool.query('INSERT INTO pricing (vehicle_type, rate) VALUES ("lostCardFee", 50)');
      }
    } catch (e) {
      // ignore
    }

    // Migration: add new columns if they do not exist
    try {
      await currentPool.query('ALTER TABLE vehicles ADD COLUMN cardLost BOOLEAN DEFAULT FALSE');
      await currentPool.query('ALTER TABLE vehicles ADD COLUMN lostCardName VARCHAR(255)');
      await currentPool.query('ALTER TABLE vehicles ADD COLUMN lostCardPhone VARCHAR(50)');
    } catch (e) {
      // Ignorar se as colunas já existirem
    }
    try {
      await currentPool.query('ALTER TABLE vehicles ADD COLUMN rentalId VARCHAR(50)');
    } catch (e) {
      // Ignorar se a coluna já existir
    }

    try {
      await currentPool.query('ALTER TABLE lost_cards ADD COLUMN name VARCHAR(255)');
      await currentPool.query('ALTER TABLE lost_cards ADD COLUMN phone VARCHAR(50)');
    } catch (e) {
      // Ignorar
    }

    console.log('Tabelas do MySQL verificadas/criadas com sucesso.');
    isDbConnected = true;
    dbConnectionError = null;
  } catch (error) {
    console.error('Erro ao inicializar o banco de dados MySQL:', error.message);
    isDbConnected = false;
    dbConnectionError = error.message;
  }
}

export async function getVehicles() {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  
  // Atualiza para 'stored' os veículos ativos que passaram de 30 dias (30 * 24 * 60 * 60 * 1000 = 2592000000)
  const thirtyDaysAgo = Date.now() - 2592000000;
  await getPool().query('UPDATE vehicles SET status = "stored" WHERE status = "active" AND checkInTime <= ?', [thirtyDaysAgo]);

  const [rows] = await getPool().query('SELECT * FROM vehicles ORDER BY checkInTime DESC');
  // Converter os tipos
  return rows.map(r => ({
    ...r,
    price: r.price ? parseFloat(r.price) : undefined,
    cardLost: !!r.cardLost,
  }));
}

export async function checkInVehicle(vehicle) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const query = `
    INSERT INTO vehicles (id, type, identifier, ownerName, cardNumber, checkInTime, status, rentalId)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  await getPool().query(query, [
    vehicle.id, vehicle.type, vehicle.identifier, vehicle.ownerName, vehicle.cardNumber, vehicle.checkInTime, vehicle.status, vehicle.rentalId || null
  ]);
}

export async function revertCheckOut(id) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const query = `
    UPDATE vehicles 
    SET status = 'active', checkOutTime = NULL, price = NULL, paymentMethod = NULL
    WHERE id = ?
  `;
  await getPool().query(query, [id]);
  
  const [rows] = await getPool().query('SELECT * FROM vehicles WHERE id = ?', [id]);
  if (!rows || rows.length === 0) return null;
  return { ...rows[0], cardLost: !!rows[0].cardLost };
}

export async function revertCheckIn(id) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  await getPool().query('DELETE FROM vehicles WHERE id = ?', [id]);
  return true;
}

export async function checkOutVehicle(id, price, paymentMethod, checkOutTime, customerCardId, checkInTime, rentalId) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);

  if (rentalId) {
    try {
      await getPool().query('ALTER TABLE vehicles ADD COLUMN rentalId VARCHAR(100)');
    } catch (e) {
      // column may already exist
    }
  }
  
  let query, params;
  if (checkInTime && rentalId) {
    query = `
      UPDATE vehicles 
      SET status = 'completed', checkOutTime = ?, price = ?, paymentMethod = ?, customerCardId = ?, checkInTime = ?, rentalId = ?
      WHERE id = ?
    `;
    params = [checkOutTime, price, paymentMethod, customerCardId || null, checkInTime, rentalId, id];
  } else if (checkInTime) {
    query = `
      UPDATE vehicles 
      SET status = 'completed', checkOutTime = ?, price = ?, paymentMethod = ?, customerCardId = ?, checkInTime = ?
      WHERE id = ?
    `;
    params = [checkOutTime, price, paymentMethod, customerCardId || null, checkInTime, id];
  } else if (rentalId) {
    query = `
      UPDATE vehicles 
      SET status = 'completed', checkOutTime = ?, price = ?, paymentMethod = ?, customerCardId = ?, rentalId = ?
      WHERE id = ?
    `;
    params = [checkOutTime, price, paymentMethod, customerCardId || null, rentalId, id];
  } else {
    query = `
      UPDATE vehicles 
      SET status = 'completed', checkOutTime = ?, price = ?, paymentMethod = ?, customerCardId = ?
      WHERE id = ?
    `;
    params = [checkOutTime, price, paymentMethod, customerCardId || null, id];
  }

  await getPool().query(query, params);
  
  const [rows] = await getPool().query('SELECT * FROM vehicles WHERE id = ?', [id]);
  if (!rows || rows.length === 0) return null;
  return { ...rows[0], price: rows[0].price !== null && rows[0].price !== undefined ? parseFloat(rows[0].price) : undefined, cardLost: !!rows[0].cardLost };
}

export async function payFiado(id, paymentMethod, paymentDate, amountToPay, discountAmount = 0) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  
  // try to add columns if they don't exist
  try {
    await getPool().query('ALTER TABLE vehicles ADD COLUMN isFiadoPaid BOOLEAN DEFAULT FALSE');
    await getPool().query('ALTER TABLE vehicles ADD COLUMN fiadoPaymentDate BIGINT');
    await getPool().query('ALTER TABLE vehicles ADD COLUMN fiadoPaymentMethod VARCHAR(50)');
    await getPool().query('ALTER TABLE vehicles ADD COLUMN fiadoPaidAmount DECIMAL(10, 2) DEFAULT 0.00');
    await getPool().query('ALTER TABLE vehicles ADD COLUMN fiadoDiscountAmount DECIMAL(10, 2) DEFAULT 0.00');
  } catch (e) {
    // ignores
  }

  const [currentRows] = await getPool().query('SELECT * FROM vehicles WHERE id = ?', [id]);
  if (!currentRows || currentRows.length === 0) return null;
  const currentData = currentRows[0];
  const totalPrice = currentData.price ? parseFloat(currentData.price) : 0;
  const currentPaid = currentData.fiadoPaidAmount ? parseFloat(currentData.fiadoPaidAmount) : 0;
  const currentDiscount = currentData.fiadoDiscountAmount ? parseFloat(currentData.fiadoDiscountAmount) : 0;
  const remainingBefore = Math.max(0, totalPrice - currentPaid);
  const appliedPay = Math.min(remainingBefore, Math.max(0, Number(amountToPay) || 0));
  const appliedDisc = Math.min(Math.max(0, remainingBefore - appliedPay), Math.max(0, Number(discountAmount) || 0));
  const newPaid = Math.min(totalPrice, Number((currentPaid + appliedPay + appliedDisc).toFixed(2)));
  const newDiscount = Number((currentDiscount + appliedDisc).toFixed(2));
  const isFullyPaid = newPaid >= totalPrice - 0.001;

  const query = `
    UPDATE vehicles 
    SET isFiadoPaid = ?, fiadoPaymentDate = ?, fiadoPaymentMethod = ?, fiadoPaidAmount = ?, fiadoDiscountAmount = ?
    WHERE id = ?
  `;
  await getPool().query(query, [isFullyPaid ? 1 : 0, paymentDate, paymentMethod, newPaid, newDiscount, id]);
  
  const [rows] = await getPool().query('SELECT * FROM vehicles WHERE id = ?', [id]);
  if (!rows || rows.length === 0) return null;
  return {
    ...rows[0],
    price: rows[0].price ? parseFloat(rows[0].price) : undefined,
    fiadoPaidAmount: parseFloat(rows[0].fiadoPaidAmount),
    fiadoDiscountAmount: rows[0].fiadoDiscountAmount ? parseFloat(rows[0].fiadoDiscountAmount) : 0
  };
}

export async function reportLostCard(id, lostCardName, lostCardPhone) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const query = `
    UPDATE vehicles 
    SET cardLost = TRUE, lostCardName = ?, lostCardPhone = ?
    WHERE id = ?
  `;
  await getPool().query(query, [lostCardName, lostCardPhone, id]);
  
  const [rows] = await getPool().query('SELECT * FROM vehicles WHERE id = ?', [id]);
  if (!rows || rows.length === 0) return null;
  return { ...rows[0], price: rows[0].price ? parseFloat(rows[0].price) : undefined, cardLost: !!rows[0].cardLost };
}

export async function getPricing() {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const [rows] = await getPool().query('SELECT vehicle_type, rate FROM pricing');
  const pricing = {};
  rows.forEach(r => {
    pricing[r.vehicle_type] = parseFloat(r.rate);
  });
  return pricing;
}

export async function updatePricing(pricingObj) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const queries = Object.entries(pricingObj).map(([type, rate]) => {
    return getPool().query('INSERT INTO pricing (vehicle_type, rate) VALUES (?, ?) ON DUPLICATE KEY UPDATE rate = ?', [type, rate, rate]);
  });
  await Promise.all(queries);
  return getPricing();
}

export async function checkSpotTaken(cardNumber) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const [rows] = await getPool().query('SELECT COUNT(*) as count FROM vehicles WHERE cardNumber = ? AND status IN ("active", "stored")', [cardNumber]);
  return rows[0].count > 0;
}

export async function getLostCards() {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const [rows] = await getPool().query('SELECT card_number as cardNumber, name, phone FROM lost_cards');
  return rows;
}

export async function addLostCard(cardNumber, name, phone) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  await getPool().query('INSERT INTO lost_cards (card_number, name, phone) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE name = ?, phone = ?', [cardNumber, name || null, phone || null, name || null, phone || null]);
}

export async function removeLostCard(cardNumber) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  await getPool().query('DELETE FROM lost_cards WHERE card_number = ?', [cardNumber]);
}

export async function getCustomerCards() {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const [rows] = await getPool().query('SELECT * FROM customer_cards');
  return rows.map(r => ({ ...r, balance: r.balance ? parseFloat(r.balance) : 0 }));
}

export async function addCustomerCard(card) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const query = `
    INSERT INTO customer_cards (id, cardNumber, ownerName, phone, type, balance)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  await getPool().query(query, [
    card.id, card.cardNumber, card.ownerName, card.phone || '', card.type, card.balance || 0
  ]);
  return card;
}

export async function updateCustomerCard(id, data) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  
  // Create lastPaymentMethod column if it doesn't exist
  try {
    await getPool().query('ALTER TABLE customer_cards ADD COLUMN lastPaymentMethod VARCHAR(50)');
  } catch (e) {
    // Ignore duplicate column error
  }

  // Fetch current data to merge
  const [rows] = await getPool().query('SELECT * FROM customer_cards WHERE id = ?', [id]);
  if (rows.length === 0) return null;
  const currentData = rows[0];
  const mergedData = { ...currentData, ...data };

  // Update
  const query = `
    UPDATE customer_cards 
    SET cardNumber = ?, ownerName = ?, phone = ?, type = ?, balance = ?, lastPaymentMethod = ?
    WHERE id = ?
  `;
  await getPool().query(query, [
    mergedData.cardNumber, 
    mergedData.ownerName, 
    mergedData.phone || '', 
    mergedData.type, 
    mergedData.balance || 0, 
    mergedData.lastPaymentMethod || null,
    id
  ]);
  return mergedData;
}

export async function removeCustomerCard(id) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  await getPool().query('DELETE FROM customer_cards WHERE id = ?', [id]);
}

export async function getOperators() {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const [rows] = await getPool().query('SELECT * FROM operators');
  return rows;
}

export async function addOperator(operator) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  await getPool().query('INSERT INTO operators (id, name) VALUES (?, ?)', [operator.id, operator.name]);
  return operator;
}

export async function removeOperator(id) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  await getPool().query('DELETE FROM operators WHERE id = ?', [id]);
}

export async function getShifts() {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const [rows] = await getPool().query('SELECT * FROM shifts ORDER BY startTime DESC');
  return rows.map(r => ({
    ...r,
    initialChange: r.initialChange ? parseFloat(r.initialChange) : 0,
    finalChange: r.finalChange ? parseFloat(r.finalChange) : undefined,
    summary: r.summary ? (typeof r.summary === 'string' ? JSON.parse(r.summary) : r.summary) : undefined
  }));
}

export async function addShift(shift) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const query = `
    INSERT INTO shifts (id, operatorName, startTime, endTime, initialChange, finalChange, status, summary)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  await getPool().query(query, [
    shift.id, shift.operatorName, shift.startTime, shift.endTime || null, 
    shift.initialChange, shift.finalChange || null, shift.status, 
    shift.summary ? JSON.stringify(shift.summary) : null
  ]);
  return shift;
}

export async function updateShift(id, data) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  
  const [existing] = await getPool().query('SELECT * FROM shifts WHERE id = ?', [id]);
  if (!existing || existing.length === 0) return null;
  const currentItem = existing[0];
  
  const updatedData = {
     ...currentItem,
     ...data
  };

  const query = `
    UPDATE shifts 
    SET operatorName = ?, startTime = ?, endTime = ?, initialChange = ?, finalChange = ?, status = ?, summary = ?
    WHERE id = ?
  `;
  await getPool().query(query, [
    updatedData.operatorName, updatedData.startTime, updatedData.endTime || null, 
    updatedData.initialChange, updatedData.finalChange || null, updatedData.status, 
    updatedData.summary ? JSON.stringify(updatedData.summary) : null,
    id
  ]);
  return updatedData;
}

export async function getTransactions() {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const [rows] = await getPool().query('SELECT * FROM transactions ORDER BY date DESC');
  return rows.map(r => ({
    ...r,
    amount: r.amount ? parseFloat(r.amount) : 0,
    fiadoPaidAmount: r.fiadoPaidAmount ? parseFloat(r.fiadoPaidAmount) : 0,
    isFiadoPaid: r.isFiadoPaid !== undefined ? !!r.isFiadoPaid : undefined
  }));
}

export async function addTransaction(transaction) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  try {
    await getPool().query('ALTER TABLE transactions ADD COLUMN paymentMethod VARCHAR(50)');
    await getPool().query('ALTER TABLE transactions ADD COLUMN isFiadoPaid BOOLEAN DEFAULT FALSE');
    await getPool().query('ALTER TABLE transactions ADD COLUMN fiadoPaymentDate BIGINT');
    await getPool().query('ALTER TABLE transactions ADD COLUMN fiadoPaymentMethod VARCHAR(50)');
    await getPool().query('ALTER TABLE transactions ADD COLUMN fiadoPaidAmount DECIMAL(10, 2) DEFAULT 0.00');
  } catch (e) {
    // ignore if columns already exist
  }
  try {
    await getPool().query('ALTER TABLE transactions ADD COLUMN category VARCHAR(100)');
  } catch (e) { /* ignore */ }
  try {
    await getPool().query('ALTER TABLE transactions ADD COLUMN operator VARCHAR(100)');
  } catch (e) { /* ignore */ }
  try {
    await getPool().query('ALTER TABLE transactions ADD COLUMN editedAt BIGINT');
  } catch (e) { /* ignore */ }
  try {
    await getPool().query('ALTER TABLE transactions ADD COLUMN editedBy VARCHAR(100)');
  } catch (e) { /* ignore */ }

  const query = `
    INSERT INTO transactions (id, description, amount, date, type, category, operator, paymentMethod, isFiadoPaid, fiadoPaidAmount)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  await getPool().query(query, [
    transaction.id,
    transaction.description,
    transaction.amount,
    transaction.date,
    transaction.type,
    transaction.category || null,
    transaction.operator || null,
    transaction.paymentMethod || null,
    transaction.isFiadoPaid ? 1 : 0,
    transaction.fiadoPaidAmount || 0
  ]);
}

export async function updateTransaction(id, data) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  try {
    await getPool().query('ALTER TABLE transactions ADD COLUMN paymentMethod VARCHAR(50)');
  } catch (e) { /* ignore */ }
  try {
    await getPool().query('ALTER TABLE transactions ADD COLUMN category VARCHAR(100)');
  } catch (e) { /* ignore */ }
  try {
    await getPool().query('ALTER TABLE transactions ADD COLUMN operator VARCHAR(100)');
  } catch (e) { /* ignore */ }
  try {
    await getPool().query('ALTER TABLE transactions ADD COLUMN editedAt BIGINT');
  } catch (e) { /* ignore */ }
  try {
    await getPool().query('ALTER TABLE transactions ADD COLUMN editedBy VARCHAR(100)');
  } catch (e) { /* ignore */ }

  const [existingRows] = await getPool().query('SELECT * FROM transactions WHERE id = ?', [id]);
  if (!existingRows || existingRows.length === 0) return null;

  const allowed = ['description', 'amount', 'date', 'type', 'category', 'operator', 'paymentMethod', 'editedAt', 'editedBy'];
  const sets = [];
  const values = [];
  for (const key of allowed) {
    if (data[key] !== undefined) {
      sets.push(`${key} = ?`);
      values.push(data[key]);
    }
  }
  if (sets.length > 0) {
    values.push(id);
    await getPool().query(`UPDATE transactions SET ${sets.join(', ')} WHERE id = ?`, values);
  }

  const [rows] = await getPool().query('SELECT * FROM transactions WHERE id = ?', [id]);
  if (!rows || rows.length === 0) return null;
  return {
    ...rows[0],
    amount: rows[0].amount ? parseFloat(rows[0].amount) : 0,
    fiadoPaidAmount: rows[0].fiadoPaidAmount ? parseFloat(rows[0].fiadoPaidAmount) : 0,
    isFiadoPaid: rows[0].isFiadoPaid !== undefined ? !!rows[0].isFiadoPaid : undefined
  };
}

export async function payFiadoTransaction(id, paymentMethod, paymentDate, amountToPay, discountAmount = 0) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  try {
    await getPool().query('ALTER TABLE transactions ADD COLUMN paymentMethod VARCHAR(50)');
    await getPool().query('ALTER TABLE transactions ADD COLUMN isFiadoPaid BOOLEAN DEFAULT FALSE');
    await getPool().query('ALTER TABLE transactions ADD COLUMN fiadoPaymentDate BIGINT');
    await getPool().query('ALTER TABLE transactions ADD COLUMN fiadoPaymentMethod VARCHAR(50)');
    await getPool().query('ALTER TABLE transactions ADD COLUMN fiadoPaidAmount DECIMAL(10, 2) DEFAULT 0.00');
    await getPool().query('ALTER TABLE transactions ADD COLUMN fiadoDiscountAmount DECIMAL(10, 2) DEFAULT 0.00');
  } catch (e) {
    // ignore
  }
  const [currentRows] = await getPool().query('SELECT * FROM transactions WHERE id = ?', [id]);
  if (!currentRows || currentRows.length === 0) return null;
  const currentData = currentRows[0];
  const currentPaid = currentData.fiadoPaidAmount ? parseFloat(currentData.fiadoPaidAmount) : 0;
  const currentDiscount = currentData.fiadoDiscountAmount ? parseFloat(currentData.fiadoDiscountAmount) : 0;
  const totalAmount = currentData.amount ? parseFloat(currentData.amount) : 0;
  const remainingBefore = Math.max(0, totalAmount - currentPaid);
  const appliedPay = Math.min(remainingBefore, Math.max(0, Number(amountToPay) || 0));
  const appliedDisc = Math.min(Math.max(0, remainingBefore - appliedPay), Math.max(0, Number(discountAmount) || 0));
  const newPaid = Math.min(totalAmount, Number((currentPaid + appliedPay + appliedDisc).toFixed(2)));
  const newDiscount = Number((currentDiscount + appliedDisc).toFixed(2));
  const isFullyPaid = newPaid >= totalAmount - 0.001;

  await getPool().query(
    'UPDATE transactions SET isFiadoPaid = ?, fiadoPaymentDate = ?, fiadoPaymentMethod = ?, fiadoPaidAmount = ?, fiadoDiscountAmount = ? WHERE id = ?',
    [isFullyPaid ? 1 : 0, paymentDate, paymentMethod, newPaid, newDiscount, id]
  );

  const [rows] = await getPool().query('SELECT * FROM transactions WHERE id = ?', [id]);
  if (!rows || rows.length === 0) return null;
  return {
    ...rows[0],
    amount: rows[0].amount ? parseFloat(rows[0].amount) : 0,
    fiadoPaidAmount: rows[0].fiadoPaidAmount ? parseFloat(rows[0].fiadoPaidAmount) : 0,
    fiadoDiscountAmount: rows[0].fiadoDiscountAmount ? parseFloat(rows[0].fiadoDiscountAmount) : 0,
    isFiadoPaid: !!rows[0].isFiadoPaid
  };
}

export async function removeTransaction(id) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  await getPool().query('DELETE FROM transactions WHERE id = ?', [id]);
}

export async function getSpotRentals() {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const [rows] = await getPool().query('SELECT * FROM spot_rentals ORDER BY createdAt DESC');
  return rows.map(r => ({
    ...r,
    price: r.price ? parseFloat(r.price) : 0
  }));
}

export async function addSpotRental(rental) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const query = `
    INSERT INTO spot_rentals (id, ownerName, phone, vehicleType, vehicleIdentifier, mode, spotNumber, startDate, endDate, price, paymentMethod, status, notes, createdAt, operatorName)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  await getPool().query(query, [
    rental.id,
    rental.ownerName,
    rental.phone || null,
    rental.vehicleType,
    rental.vehicleIdentifier || null,
    rental.mode,
    rental.spotNumber || null,
    rental.startDate,
    rental.endDate,
    rental.price || 0,
    rental.paymentMethod,
    rental.status || 'active',
    rental.notes || null,
    rental.createdAt || Date.now(),
    rental.operatorName || null
  ]);
  return rental;
}

export async function updateSpotRental(id, data) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  const [existing] = await getPool().query('SELECT * FROM spot_rentals WHERE id = ?', [id]);
  if (!existing || existing.length === 0) return null;
  const updated = { ...existing[0], ...data };
  const query = `
    UPDATE spot_rentals
    SET ownerName = ?, phone = ?, vehicleType = ?, vehicleIdentifier = ?, mode = ?, spotNumber = ?, startDate = ?, endDate = ?, price = ?, paymentMethod = ?, status = ?, notes = ?, operatorName = ?
    WHERE id = ?
  `;
  await getPool().query(query, [
    updated.ownerName,
    updated.phone || null,
    updated.vehicleType,
    updated.vehicleIdentifier || null,
    updated.mode,
    updated.spotNumber || null,
    updated.startDate,
    updated.endDate,
    updated.price || 0,
    updated.paymentMethod,
    updated.status || 'active',
    updated.notes || null,
    updated.operatorName || null,
    id
  ]);
  return { ...updated, price: updated.price ? parseFloat(updated.price) : 0 };
}

export async function removeSpotRental(id) {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  await getPool().query('DELETE FROM spot_rentals WHERE id = ?', [id]);
}

let financeTablesReady = false;
async function ensureFinanceTables() {
  if (!isDbConnected) throw new Error("A conexão com o banco de dados falhou: " + dbConnectionError);
  if (financeTablesReady) return;
  await getPool().query(`
    CREATE TABLE IF NOT EXISTS financial_records (
      id VARCHAR(100) NOT NULL,
      kind VARCHAR(50) NOT NULL,
      payload LONGTEXT NOT NULL,
      createdAt BIGINT NOT NULL,
      PRIMARY KEY (kind, id)
    )
  `);
  financeTablesReady = true;
}

async function getFinanceKind(kind) {
  await ensureFinanceTables();
  const [rows] = await getPool().query('SELECT payload FROM financial_records WHERE kind = ? ORDER BY createdAt DESC', [kind]);
  return rows.map(r => {
    try { return JSON.parse(r.payload); } catch { return null; }
  }).filter(Boolean);
}

async function addFinanceKind(kind, item) {
  await ensureFinanceTables();
  await getPool().query(
    'INSERT INTO financial_records (id, kind, payload, createdAt) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE payload = VALUES(payload)',
    [String(item.id), kind, JSON.stringify(item), item.createdAt || item.date || Date.now()]
  );
  return item;
}

async function updateFinanceKind(kind, id, data) {
  await ensureFinanceTables();
  const [rows] = await getPool().query('SELECT payload FROM financial_records WHERE kind = ? AND id = ?', [kind, String(id)]);
  if (!rows || rows.length === 0) return null;
  const existing = JSON.parse(rows[0].payload);
  const updated = { ...existing, ...data };
  await getPool().query('UPDATE financial_records SET payload = ? WHERE kind = ? AND id = ?', [JSON.stringify(updated), kind, String(id)]);
  return updated;
}

async function removeFinanceKind(kind, id) {
  await ensureFinanceTables();
  await getPool().query('DELETE FROM financial_records WHERE kind = ? AND id = ?', [kind, String(id)]);
}

export const getFinancialAccounts = () => getFinanceKind('accounts');
export const addFinancialAccount = (item) => addFinanceKind('accounts', item);
export const updateFinancialAccount = (id, data) => updateFinanceKind('accounts', id, data);
export const removeFinancialAccount = (id) => removeFinanceKind('accounts', id);

export const getFinancialOwners = () => getFinanceKind('owners');
export const addFinancialOwner = (item) => addFinanceKind('owners', item);
export const updateFinancialOwner = (id, data) => updateFinanceKind('owners', id, data);
export const removeFinancialOwner = (id) => removeFinanceKind('owners', id);

export const getFinancialEntries = () => getFinanceKind('entries');
export const addFinancialEntry = (item) => addFinanceKind('entries', item);
export const updateFinancialEntry = (id, data) => updateFinanceKind('entries', id, data);
export const removeFinancialEntry = (id) => removeFinanceKind('entries', id);

export const getFinancialPayables = () => getFinanceKind('payables');
export const addFinancialPayable = (item) => addFinanceKind('payables', item);
export const updateFinancialPayable = (id, data) => updateFinanceKind('payables', id, data);
export const removeFinancialPayable = (id) => removeFinanceKind('payables', id);

export const getFinancialCategories = () => getFinanceKind('categories');
export const addFinancialCategory = (item) => addFinanceKind('categories', item);
export const updateFinancialCategory = async (id, data) => {
  await ensureFinanceTables();
  const [rows] = await getPool().query('SELECT payload FROM financial_records WHERE kind = ? AND id = ?', ['categories', String(id)]);
  const existing = rows && rows.length > 0 ? JSON.parse(rows[0].payload) : { id: String(id), createdAt: Date.now() };
  const updated = { ...existing, ...data, id: String(id) };
  await getPool().query(
    'INSERT INTO financial_records (id, kind, payload, createdAt) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE payload = VALUES(payload)',
    [String(id), 'categories', JSON.stringify(updated), updated.createdAt || Date.now()]
  );
  return updated;
};
export const removeFinancialCategory = (id) => removeFinanceKind('categories', id);


