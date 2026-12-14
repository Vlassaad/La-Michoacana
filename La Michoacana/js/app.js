/* =========================================
   Buscador: resalta coincidencias y se desplaza a la primera
   Lee el parámetro ?search= (o ?buscar=) de la URL
========================================= */

(function () {
    "use strict";

    const params = new URLSearchParams(window.location.search);
    const consulta = (params.get("search") || params.get("buscar") || "").trim();

    if (consulta.length < 2) return;

    const zona = document.querySelector("main");
    if (!zona) return;

    function normalizar(texto) {
        return Array.from(texto)
            .map(function (c) {
                return c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
            })
            .join("");
    }

    const buscado = normalizar(consulta);

    const walker = document.createTreeWalker(zona, NodeFilter.SHOW_TEXT, {
        acceptNode: function (nodo) {
            const padre = nodo.parentElement;
            if (!padre || !nodo.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
            if (padre.closest("script, style, noscript, mark")) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
        }
    });

    const nodos = [];
    while (walker.nextNode()) nodos.push(walker.currentNode);

    const marcas = [];

    nodos.forEach(function (nodo) {
        const original = nodo.nodeValue;
        const normal = normalizar(original);

        const posiciones = [];
        let i = normal.indexOf(buscado);
        while (i !== -1) {
            posiciones.push(i);
            i = normal.indexOf(buscado, i + buscado.length);
        }
        if (posiciones.length === 0) return;

        for (let k = posiciones.length - 1; k >= 0; k--) {
            const inicio = posiciones[k];
            const rango = document.createRange();
            rango.setStart(nodo, inicio);
            rango.setEnd(nodo, inicio + buscado.length);

            const marca = document.createElement("mark");
            marca.className = "resaltado";
            rango.surroundContents(marca);
            marcas.unshift(marca);
        }
    });

    if (marcas.length > 0) {
        marcas[0].scrollIntoView({ behavior: "smooth", block: "center" });
        marcas[0].classList.add("resaltado-actual");
    } else {
        const aviso = document.createElement("p");
        aviso.className = "aviso-busqueda";
        aviso.setAttribute("role", "status");
        aviso.textContent = "No se encontraron resultados para \u201C" + consulta + "\u201D.";
        zona.insertBefore(aviso, zona.firstChild);
    }
})();

/* =========================================
   Tienda en línea: carrito, pedido y envío por WhatsApp
========================================= */

(function () {
    "use strict";

    const NUMERO_WHATSAPP_SITIO = "529213075267";

    const CATALOGO = {
        p1: {
            id: "p1",
            nombre: "Paleta de agua",
            precio: 20,
            imagen: "../img/paletas-de-agua.jpg"
        },
        p2: {
            id: "p2",
            nombre: "Paleta de crema",
            precio: 25,
            imagen: "../img/paletas-de-crema.jpg"
        },
        p3: {
            id: "p3",
            nombre: "Helado",
            precio: 45,
            imagen: "../img/helados-vaso.png"
        },
        p4: {
            id: "p4",
            nombre: "Agua fresca",
            precio: 30,
            imagen: "../img/aguas-frescas.png"
        },
        p5: {
            id: "p5",
            nombre: "Fruta preparada",
            precio: 55,
            imagen: "../img/fruta-preparada.png"
        },
        p6: {
            id: "p6",
            nombre: "Mangonada",
            precio: 50,
            imagen: "https://images.unsplash.com/photo-1570197788417-0e82375c9371?auto=format&fit=crop&w=800&q=80"
        },
        p7: {
            id: "p7",
            nombre: "Esquimal",
            precio: 35,
            imagen: "../img/esquimales.jpe"
        },
        p8: {
            id: "p8",
            nombre: "Chocobanana",
            precio: 30,
            imagen: "../img/chocobananas.jpg"
        },
        p9: {
            id: "p9",
            nombre: "Elote preparado",
            precio: 40,
            imagen: "../img/elotes%20preparados.jpe"
        }
    };

    const STORAGE_CARRITO = "michoacana_carrito_v1";
    const STORAGE_PEDIDOS = "michoacana_pedidos_v1";

    let carrito = cargarCarrito();

    function cargarCarrito() {
        try {
            const raw = localStorage.getItem(STORAGE_CARRITO);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (_e) {
            return [];
        }
    }

    function guardarCarrito() {
        try {
            localStorage.setItem(STORAGE_CARRITO, JSON.stringify(carrito));
        } catch (_e) {
            // Ignora errores de almacenamiento restringido
        }
    }

    function cargarPedidos() {
        try {
            const raw = localStorage.getItem(STORAGE_PEDIDOS);
            const parsed = raw ? JSON.parse(raw) : {};
            return parsed && typeof parsed === "object" ? parsed : {};
        } catch (_e) {
            return {};
        }
    }

    function guardarPedido(pedido) {
        try {
            const pedidos = cargarPedidos();
            pedidos[pedido.folio] = pedido;
            localStorage.setItem(STORAGE_PEDIDOS, JSON.stringify(pedidos));
        } catch (_e) {
            // Ignora errores de almacenamiento restringido
        }
    }

    function formatearMoneda(cantidad) {
        return "$" + Number(cantidad || 0).toFixed(2);
    }

    function calcularTotal() {
        return carrito.reduce(function (acum, item) {
            const prod = CATALOGO[item.id];
            if (!prod) return acum;
            return acum + prod.precio * item.cantidad;
        }, 0);
    }

    function calcularCantidadTotal() {
        return carrito.reduce(function (acum, item) {
            return acum + item.cantidad;
        }, 0);
    }

    function actualizarContador() {
        const contador = document.getElementById("contador-carrito");
        if (contador) {
            contador.textContent = String(calcularCantidadTotal());
        }
    }

    function actualizarTotalDOM() {
        const totalEl = document.getElementById("total-carrito");
        if (totalEl) {
            totalEl.textContent = formatearMoneda(calcularTotal());
        }
    }

    function renderizarCarrito() {
        actualizarContador();
        actualizarTotalDOM();

        const lista = document.getElementById("lista-carrito");
        if (!lista) return;

        if (carrito.length === 0) {
            lista.textContent = "Tu carrito está vacío.";
            return;
        }

        lista.textContent = "";

        carrito.forEach(function (item) {
            const prod = CATALOGO[item.id];
            if (!prod) return;

            const fila = document.createElement("div");
            fila.className = "carrito-fila";

            const info = document.createElement("div");
            const img = document.createElement("img");
            img.src = prod.imagen;
            img.alt = prod.nombre;
            img.loading = "lazy";

            const texto = document.createElement("span");
            texto.textContent = prod.nombre + " (" + formatearMoneda(prod.precio) + " c/u)";

            info.appendChild(img);
            info.appendChild(texto);

            const controlCant = document.createElement("div");
            const inputCant = document.createElement("input");
            inputCant.type = "number";
            inputCant.min = "1";
            inputCant.max = "99";
            inputCant.value = String(item.cantidad);
            inputCant.setAttribute("aria-label", "Cantidad de " + prod.nombre);
            inputCant.addEventListener("change", function () {
                cambiarCantidad(item.id, parseInt(inputCant.value, 10));
            });
            controlCant.appendChild(inputCant);

            const subtotalEl = document.createElement("strong");
            subtotalEl.textContent = formatearMoneda(prod.precio * item.cantidad);

            const btnEliminar = document.createElement("button");
            btnEliminar.type = "button";
            btnEliminar.className = "btn-eliminar";
            btnEliminar.textContent = "Eliminar";
            btnEliminar.setAttribute("aria-label", "Eliminar " + prod.nombre + " del carrito");
            btnEliminar.addEventListener("click", function () {
                eliminarProducto(item.id);
            });

            fila.appendChild(info);
            fila.appendChild(controlCant);
            fila.appendChild(subtotalEl);
            fila.appendChild(btnEliminar);

            lista.appendChild(fila);
        });
    }

    function agregarProducto(idProducto) {
        const prod = CATALOGO[idProducto];
        if (!prod) return;

        const existente = carrito.find(function (item) {
            return item.id === idProducto;
        });

        if (existente) {
            existente.cantidad += 1;
        } else {
            carrito.push({ id: idProducto, cantidad: 1 });
        }

        guardarCarrito();
        renderizarCarrito();
    }

    function cambiarCantidad(idProducto, nuevaCantidad) {
        if (!Number.isFinite(nuevaCantidad) || nuevaCantidad < 1) {
            eliminarProducto(idProducto);
            return;
        }

        const item = carrito.find(function (elem) {
            return elem.id === idProducto;
        });

        if (item) {
            item.cantidad = Math.min(99, nuevaCantidad);
            guardarCarrito();
            renderizarCarrito();
        }
    }

    function eliminarProducto(idProducto) {
        carrito = carrito.filter(function (item) {
            return item.id !== idProducto;
        });
        guardarCarrito();
        renderizarCarrito();
    }

    function vaciarCarrito() {
        carrito = [];
        guardarCarrito();
        renderizarCarrito();
    }

    function generarFolio() {
        const numero = Math.floor(100000 + Math.random() * 900000);
        return "LM-" + numero;
    }

    function construirUrlWhatsAppPedido(pedido) {
        const lineasProductos = pedido.articulos.map(function (art) {
            return "• " + art.cantidad + "x " + art.nombre + " (" + formatearMoneda(art.subtotal) + ")";
        });

        const mensaje = [
            "¡Hola La Michoacana! Quiero confirmar mi pedido:",
            "Folio: *" + pedido.folio + "*",
            "Cliente: " + pedido.nombre,
            "Teléfono: " + pedido.telefono,
            "Entrega: " + pedido.entrega,
            "Dirección: " + pedido.direccion,
            pedido.referencias ? "Referencias: " + pedido.referencias : null,
            "Pago: " + pedido.pago,
            "Productos:",
            ...lineasProductos,
            "Total: *" + formatearMoneda(pedido.total) + "*"
        ]
            .filter(Boolean)
            .join("\n");

        return "https://wa.me/" + NUMERO_WHATSAPP_SITIO + "?text=" + encodeURIComponent(mensaje);
    }

    function configurarFormularioCompra() {
        const formCompra = document.getElementById("formulario-compra");
        if (!formCompra) return;

        formCompra.addEventListener("submit", function (evento) {
            evento.preventDefault();

            if (carrito.length === 0) {
                alert("Agrega al menos un producto al carrito antes de confirmar tu pedido.");
                return;
            }

            const nombre = (document.getElementById("nombre")?.value || "").trim();
            const telefono = (document.getElementById("telefono")?.value || "").trim();
            const calle = (document.getElementById("calle")?.value || "").trim();
            const colonia = (document.getElementById("colonia")?.value || "").trim();
            const codigoPostal = (document.getElementById("codigo-postal")?.value || "").trim();
            const referencias = (document.getElementById("referencias")?.value || "").trim();
            const entrega = (document.getElementById("entrega")?.value || "").trim();
            const pago = (document.getElementById("pago")?.value || "").trim();

            const folio = generarFolio();
            const total = calcularTotal();
            const articulos = carrito.map(function (item) {
                const prod = CATALOGO[item.id];
                return {
                    nombre: prod ? prod.nombre : item.id,
                    cantidad: item.cantidad,
                    precio: prod ? prod.precio : 0,
                    subtotal: prod ? prod.precio * item.cantidad : 0
                };
            });

            const pedido = {
                folio: folio,
                nombre: nombre,
                telefono: telefono,
                direccion: calle + ", " + colonia + ", C.P. " + codigoPostal,
                referencias: referencias,
                entrega: entrega,
                pago: pago,
                articulos: articulos,
                total: total,
                estado: "Pedido registrado"
            };

            guardarPedido(pedido);

            const urlWhatsApp = construirUrlWhatsAppPedido(pedido);
            const btnWhatsApp = document.getElementById("btn-whatsapp-pedido");
            if (btnWhatsApp) {
                btnWhatsApp.href = urlWhatsApp;
            }

            const secConfirmacion = document.getElementById("confirmacion");
            const folioEl = document.getElementById("folio-generado");
            const resumenEl = document.getElementById("resumen-confirmacion");
            const inputFolioConsulta = document.getElementById("folio-consulta");

            if (folioEl) folioEl.textContent = folio;
            if (inputFolioConsulta) inputFolioConsulta.value = folio;

            if (resumenEl) {
                const detalleLineas = articulos.map(function (a) {
                    return a.cantidad + "x " + a.nombre + " (" + formatearMoneda(a.subtotal) + ")";
                });

                resumenEl.innerHTML =
                    "<p><strong>Cliente:</strong> " + nombre + "</p>" +
                    "<p><strong>Entrega:</strong> " + entrega + " (" + pedido.direccion + ")</p>" +
                    "<p><strong>Pago:</strong> " + pago + "</p>" +
                    "<p><strong>Productos:</strong> " + detalleLineas.join(", ") + "</p>" +
                    "<p><strong>Total a cubrir:</strong> " + formatearMoneda(total) + "</p>";
            }

            if (secConfirmacion) {
                secConfirmacion.classList.add("activa");
                secConfirmacion.scrollIntoView({ behavior: "smooth", block: "start" });
            }

            vaciarCarrito();
            formCompra.reset();

            // Abre WhatsApp con el mensaje del pedido listo para enviar
            window.open(urlWhatsApp, "_blank", "noopener,noreferrer");
        });
    }

    function configurarSeguimiento() {
        const formSeguimiento = document.getElementById("formulario-seguimiento");
        const resultadoEl = document.getElementById("resultado-seguimiento");
        if (!formSeguimiento || !resultadoEl) return;

        formSeguimiento.addEventListener("submit", function (evento) {
            evento.preventDefault();

            const folioBuscado = (document.getElementById("folio-consulta")?.value || "")
                .trim()
                .toUpperCase();

            const pedidos = cargarPedidos();
            const pedido = pedidos[folioBuscado];

            if (!pedido) {
                resultadoEl.innerHTML =
                    "<p>No se encontró ningún pedido con el folio <strong>" +
                    folioBuscado +
                    "</strong>.</p>";
                return;
            }

            resultadoEl.innerHTML =
                "<p><strong>Folio:</strong> " + pedido.folio + "</p>" +
                "<p><strong>Estado:</strong> " + pedido.estado + "</p>" +
                "<p><strong>Cliente:</strong> " + pedido.nombre + "</p>" +
                "<p><strong>Método de entrega:</strong> " + pedido.entrega + "</p>" +
                "<p><strong>Total:</strong> " + formatearMoneda(pedido.total) + "</p>";
        });
    }

    window.agregarProducto = agregarProducto;
    window.vaciarCarrito = vaciarCarrito;
    window.eliminarProducto = eliminarProducto;
    window.cambiarCantidad = cambiarCantidad;

    document.addEventListener("DOMContentLoaded", function () {
        renderizarCarrito();
        configurarFormularioCompra();
        configurarSeguimiento();
    });
})();