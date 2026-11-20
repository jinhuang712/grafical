// Two more diagrams the title tests read: the booking with one more layer below it, and a single row.

import type { Diagram } from "../../src/objects/index.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";

// Edges leave the last layer by the bottom, through the foot the label sits in.
export const below = readDiagram(`<diagram> {
  format: 1
  title: "Booking"
}

<layer> people {
}

<layer> apps {
}

<layer> core {
}

<layer> data {
}

<layer> ext {
}

<group> app {
}

<order> layers {
  of: @diagram
  axis: down
  items:
    @people
    @apps
    @core
    @data
    @ext
}

<order> people-order {
  of: @people
  axis: across
  items:
    @traveller
    @hotel
}

<order> apps-order {
  of: @apps
  axis: across
  items:
    @web
    @mobile
    @portal
}

<order> core-order {
  of: @core
  axis: across
  items:
    @api
}

<order> data-order {
  of: @data
  axis: across
  items:
    @cache
    @db
}

<order> ext-order {
  of: @ext
  axis: across
  items:
    @backup
    @audit
}

<node> traveller {
  type: @actor
  text: "Traveller"
  layer: @people
}

<node> hotel {
  type: @actor
  text: "Hotel staff"
  layer: @people
}

<node> web {
  type: @service
  text: "Web app"
  layer: @apps
  group: @app
}

<node> mobile {
  type: @service
  text: "Mobile app"
  layer: @apps
  group: @app
}

<node> portal {
  type: @service
  text: "Partner portal"
  layer: @apps
  group: @app
}

<node> api {
  type: @service
  text: "Booking API"
  layer: @core
  group: @app
}

<node> cache {
  type: @store
  text: "Cache"
  layer: @data
  group: @app
}

<node> db {
  type: @store
  text: "Bookings"
  layer: @data
  group: @app
}

<node> backup {
  type: @external
  text: "Backup vault"
  layer: @ext
}

<node> audit {
  type: @external
  text: "Audit log"
  layer: @ext
}

<edge> traveller-web {
  from: @traveller
  to: @web
  type: @call
}

<edge> traveller-mobile {
  from: @traveller
  to: @mobile
  type: @call
}

<edge> hotel-portal {
  from: @hotel
  to: @portal
  type: @call
}

<edge> web-api {
  from: @web
  to: @api
  type: @call
}

<edge> mobile-api {
  from: @mobile
  to: @api
  type: @call
}

<edge> portal-api {
  from: @portal
  to: @api
  type: @call
}

<edge> api-db {
  from: @api
  to: @db
  type: @call
}

<edge> api-cache {
  from: @api
  to: @cache
  type: @call
}

<edge> cache-backup {
  from: @cache
  to: @backup
  type: @call
}

<edge> db-audit {
  from: @db
  to: @audit
  type: @call
}

<label> people-label {
  on: @people
  text: "People"
}

<label> apps-label {
  on: @apps
  text: "Apps"
}

<label> core-label {
  on: @core
  text: "Core"
}

<label> data-label {
  on: @data
  text: "Data"
}

<label> ext-label {
  on: @ext
  text: "External"
}

<label> app-label {
  on: @app
  text: "Booking app"
  sublabel: "software system"
}
`) as Diagram;

// Edges run into the group's one layer from both sides.
export const oneLayer = readDiagram(`<diagram> {
  format: 1
  title: "One row"
}

<layer> top {
}

<layer> row {
}

<group> svc {
}

<order> layers {
  of: @diagram
  axis: down
  items:
    @top
    @row
}

<order> top-order {
  of: @top
  axis: across
  items:
    @user
}

<order> row-order {
  of: @row
  axis: across
  items:
    @gw
    @api
    @db
    @pay
}

<node> user {
  type: @actor
  text: "User"
  layer: @top
}

<node> gw {
  type: @service
  text: "Gateway"
  layer: @row
}

<node> api {
  type: @service
  text: "Orders API"
  layer: @row
  group: @svc
}

<node> db {
  type: @store
  text: "Orders DB"
  layer: @row
  group: @svc
}

<node> pay {
  type: @service
  text: "Payments"
  layer: @row
}

<edge> user-gw {
  from: @user
  to: @gw
  type: @call
}

<edge> gw-api {
  from: @gw
  to: @api
  type: @call
}

<edge> api-db {
  from: @api
  to: @db
  type: @call
}

<edge> db-pay {
  from: @db
  to: @pay
  type: @call
}

<label> top-label {
  on: @top
  text: "Top"
}

<label> row-label {
  on: @row
  text: "Row"
}

<label> svc-label {
  on: @svc
  text: "Orders service"
}

<label> gw-api-label {
  on: @gw-api
  text: "routes"
}
`) as Diagram;
