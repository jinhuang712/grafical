// The booking diagram the title tests read, where the owner found a label seated in a weird spot.

import type { Diagram } from "../../src/objects/index.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";

export const booking = readDiagram(`<diagram> {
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
    @db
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

<node> db {
  type: @store
  text: "Bookings"
  layer: @data
  group: @app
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

<label> app-label {
  on: @app
  text: "Booking app"
  sublabel: "software system"
}
`) as Diagram;
