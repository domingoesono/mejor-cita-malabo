import {
  pgTable,
  text,
  integer,
  timestamp,
  boolean,
  primaryKey,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("usuario"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    token: text("token").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const businesses = pgTable("businesses", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  tagline: text("tagline").notNull().default(""),
  description: text("description").notNull().default(""),
  address: text("address").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  image: text("image").notNull().default(""),
  ownerId: text("owner_id").references(() => users.id),
  opensAt: text("opens_at").notNull().default("08:00"),
  closesAt: text("closes_at").notNull().default("19:00"),
  openDays: text("open_days").notNull().default("Lun-Sáb"),
  slotMinutes: integer("slot_minutes").notNull().default(60),
  payWindowMinutes: integer("pay_window_minutes").notNull().default(60),
  ratingX10: integer("rating_x10").notNull().default(45),
  reviews: integer("reviews").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const services = pgTable(
  "services",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    /* Un producto SIEMPRE lleva imagen (obligatorio). */
    image: text("image").notNull().default(""),
    durationMinutes: integer("duration_minutes").notNull().default(60),
    priceFcfa: integer("price_fcfa").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("services_business_idx").on(t.businessId)],
);

export const reservations = pgTable(
  "reservations",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    businessId: text("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    serviceId: text("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    clientName: text("client_name").notNull(),
    clientPhone: text("client_phone").notNull(),
    date: text("date").notNull(),
    time: text("time").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    payDeadlineAt: timestamp("pay_deadline_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("pendiente"),
    paymentMethod: text("payment_method").notNull().default("Muni Dinero"),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  // OJO: el índice NO es único a propósito: una hora cancelada o liberada
  // debe poder reservarse otra vez. El choque se comprueba en código.
  (t) => [index("reservations_slot_idx").on(t.businessId, t.date, t.time)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().default("aviso"),
    title: text("title").notNull(),
    message: text("message").notNull(),
    reservationId: text("reservation_id"),
    read: boolean("read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId)],
);

export const messages = pgTable(
  "messages",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id").references(() => businesses.id, { onDelete: "cascade" }),
    reservationId: text("reservation_id"),
    fromUserId: text("from_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    read: boolean("read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("messages_business_idx").on(t.businessId), index("messages_to_idx").on(t.toUserId)],
);

/**
 * Un "Me gusta" targets a la EMPRESA (service_id = "") o a uno de sus
 * PRODUCTOS (service_id = el id del servicio). Un solo sistema para los dos.
 */
export const likes = pgTable(
  "likes",
  {
    businessId: text("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    serviceId: text("service_id").notNull().default(""),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.businessId, t.serviceId, t.userId] })],
);

/**
 * Valoración con estrellas. `service_id` vacío = la EMPRESA; con id = uno de
 * sus PRODUCTOS. Una valoración por persona y objetivo.
 */
export const ratings = pgTable(
  "ratings",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    serviceId: text("service_id").notNull().default(""),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    stars: integer("stars").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ratings_business_idx").on(t.businessId)],
);

export const follows = pgTable(
  "follows",
  {
    businessId: text("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.businessId, t.userId] })],
);

export const promos = pgTable(
  "promos",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    serviceId: text("service_id").references(() => services.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    image: text("image").notNull().default(""),
    priceFcfa: integer("price_fcfa").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("promos_business_idx").on(t.businessId)],
);

/** Solicitud para ser dueño: sólo el creador da el código de acceso. */
export const solicitudes = pgTable("solicitudes", {
  id: text("id").primaryKey(),
  nombre: text("nombre").notNull(),
  negocio: text("negocio").notNull(),
  vende: text("vende").notNull().default(""),
  whatsapp: text("whatsapp").notNull(),
  estado: text("estado").notNull().default("pendiente"),
  codigo: text("codigo").notNull().default(""),
  userId: text("user_id"),
  businessId: text("business_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Fichas de las personas que ofrecen un servicio de Comunidades. */
export const contactosComunidad = pgTable(
  "contactos_comunidad",
  {
    id: text("id").primaryKey(),
    servicio: text("servicio").notNull(),
    nombre: text("nombre").notNull(),
    telefono: text("telefono").notNull(),
    barrio: text("barrio").notNull().default(""),
    horaDesde: text("hora_desde").notNull().default("08:00"),
    horaHasta: text("hora_hasta").notNull().default("20:00"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("contactos_servicio_idx").on(t.servicio)],
);
