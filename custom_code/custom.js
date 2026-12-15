(function () {
    'use strict';

    // Palet warna 7 Kelurahan di Kecamatan Purwokerto Utara
    const KELURAHAN_COLORS = {
        'Bancarkembar': '#10b981',  // Emerald
        'Bobosan': '#0ea5e9',       // Sky Blue
        'Grendeng': '#6366f1',      // Indigo
        'Karangwangkal': '#f59e0b', // Amber
        'Pabuaran': '#14b8a6',      // Teal
        'Purwanegara': '#ec4899',   // Pink
        'Sumampir': '#8b5cf6'       // Violet
    };

    const DEFAULT_COLOR = '#10b981';

    // Inisialisasi Peta Leaflet
    const map = L.map('map', {
        zoomControl: false,
        attributionControl: true
    }).setView([-7.400, 109.240], 14);

    // Letakkan zoom control di kanan bawah di atas legenda atau kanan atas
    L.control.zoom({ position: 'topright' }).addTo(map);

    // Definisi Basemap
    const basemaps = {
        osm: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap contributors'
        }),
        satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            maxZoom: 19,
            attribution: 'Tiles &copy; Esri'
        }),
        dark: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap &copy; CARTO'
        })
    };

    let currentBasemap = basemaps.osm;
    currentBasemap.addTo(map);

    // State seleksi kelurahan
    let selectedLayer = null;
    let selectedKelurahanName = null;
    const kelurahanLayersMap = {};

    // Fungsi menghitung luas poligon (km²) menggunakan proyeksi geodesik sederhana
    function calculatePolygonAreaKm2(geojsonGeometry) {
        if (!geojsonGeometry || !geojsonGeometry.coordinates) return 0;
        const R = 6378137; // Radius bumi dalam meter

        function ringArea(coords) {
            let area = 0;
            if (coords.length > 2) {
                for (let i = 0; i < coords.length; i++) {
                    const p1 = coords[i];
                    const p2 = coords[(i + 1) % coords.length];
                    const lon1 = (p1[0] * Math.PI) / 180;
                    const lat1 = (p1[1] * Math.PI) / 180;
                    const lon2 = (p2[0] * Math.PI) / 180;
                    const lat2 = (p2[1] * Math.PI) / 180;
                    area += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
                }
                area = (area * R * R) / 2;
            }
            return Math.abs(area);
        }

        let totalMeters2 = 0;
        if (geojsonGeometry.type === 'Polygon') {
            totalMeters2 += ringArea(geojsonGeometry.coordinates[0]);
        } else if (geojsonGeometry.type === 'MultiPolygon') {
            geojsonGeometry.coordinates.forEach(poly => {
                totalMeters2 += ringArea(poly[0]);
            });
        }
        return totalMeters2 / 1_000_000;
    }

    // Style default Kelurahan
    function getKelurahanStyle(feature) {
        const name = feature.properties.kel_desa || feature.properties.ori_name;
        const color = KELURAHAN_COLORS[name] || DEFAULT_COLOR;
        const isSelected = selectedKelurahanName === name;

        return {
            color: isSelected ? '#0a192f' : '#ffffff',
            weight: isSelected ? 3.5 : 1.8,
            opacity: 1,
            fillColor: color,
            fillOpacity: isSelected ? 0.65 : 0.42,
            dashArray: isSelected ? '' : '3'
        };
    }

    // Layer 1: Batas Kecamatan Purwokerto Utara
    const kecamatanLayer = L.geoJSON(
        typeof json_KecamatanPurwokertoUtaraKECAMATAN1KecamatanPurwokertoUtaraKECAMATANKecamatanPurwokertoUtaraKECAMATAN_PLshp_1 !== 'undefined'
            ? json_KecamatanPurwokertoUtaraKECAMATAN1KecamatanPurwokertoUtaraKECAMATANKecamatanPurwokertoUtaraKECAMATAN_PLshp_1
            : null,
        {
            style: {
                color: '#0a192f',
                weight: 3.5,
                opacity: 0.95,
                fillColor: '#10b981',
                fillOpacity: 0.05,
                dashArray: '8, 5'
            },
            interactive: false
        }
    ).addTo(map);

    // Layer 2: Batas 7 Kelurahan (KEL_DESA)
    const kelurahanLayer = L.geoJSON(
        typeof json_KecamatanPurwokertoUtaraKEL_DESA1KecamatanPurwokertoUtaraKEL_DESAKecamatanPurwokertoUtaraKEL_DESA_PLshp_2 !== 'undefined'
            ? json_KecamatanPurwokertoUtaraKEL_DESA1KecamatanPurwokertoUtaraKEL_DESAKecamatanPurwokertoUtaraKEL_DESA_PLshp_2
            : null,
        {
            style: getKelurahanStyle,
            onEachFeature: function (feature, layer) {
                const props = feature.properties;
                const name = props.kel_desa || props.ori_name || 'Kelurahan';
                kelurahanLayersMap[name] = layer;

                // Label permanen di tengah poligon
                layer.bindTooltip(name, {
                    permanent: true,
                    direction: 'center',
                    className: 'kelurahan-label'
                });

                layer.on({
                    mouseover: function (e) {
                        if (selectedKelurahanName !== name) {
                            e.target.setStyle({
                                weight: 3,
                                color: '#0a192f',
                                fillOpacity: 0.6
                            });
                        }
                    },
                    mouseout: function (e) {
                        if (selectedKelurahanName !== name) {
                            kelurahanLayer.resetStyle(e.target);
                        }
                    },
                    click: function () {
                        selectKelurahan(name, layer, true);
                    }
                });
            }
        }
    ).addTo(map);

    // Pastikan batas kecamatan selalu di atas fill kelurahan
    kecamatanLayer.bringToFront();

    // Fit bounds awal ke seluruh Kecamatan Purwokerto Utara
    if (kelurahanLayer.getBounds().isValid()) {
        map.fitBounds(kelurahanLayer.getBounds(), { padding: [30, 30] });
    }

    // Fungsi memilih & menyorot kelurahan
    function selectKelurahan(name, layer, shouldZoom = true) {
        selectedKelurahanName = name;

        // Reset style semua kelurahan lalu terapkan highlight pada yang dipilih
        kelurahanLayer.eachLayer(l => kelurahanLayer.resetStyle(l));
        if (layer) {
            selectedLayer = layer;
            layer.setStyle(getKelurahanStyle(layer.feature));
            layer.bringToFront();
            kecamatanLayer.bringToFront();

            if (shouldZoom) {
                map.flyToBounds(layer.getBounds(), {
                    padding: [60, 60],
                    duration: 0.8
                });
            }

            showDetailPanel(layer.feature);
        }

        // Update active state di sidebar list
        document.querySelectorAll('.kelurahan-item').forEach(el => {
            if (el.dataset.name === name) {
                el.classList.add('active');
            } else {
                el.classList.remove('active');
            }
        });
    }

    // Tampilkan Panel Detail Informasi Kelurahan (Kanan)
    function showDetailPanel(feature) {
        const props = feature.properties;
        const name = props.kel_desa || props.ori_name || '-';
        const areaKm2 = calculatePolygonAreaKm2(feature.geometry);
        const areaHa = areaKm2 * 100;

        document.getElementById('detail-title').textContent = props.nama || `Kelurahan ${name}`;
        document.getElementById('detail-luas').textContent = `${areaKm2.toFixed(2)} km² (${areaHa.toFixed(1)} ha)`;

        const attributes = [
            { label: 'Kode Kelurahan', value: props.kode_kd || '-' },
            { label: 'Jenis Wilayah', value: props.jenis_kd || 'Kelurahan' },
            { label: 'Kecamatan', value: props.kecamata || 'Purwokerto Utara' },
            { label: 'Kabupaten', value: props.kab_kota || 'Banyumas' },
            { label: 'Provinsi', value: props.provinsi || 'Jawa Tengah' }
        ];

        const container = document.getElementById('detail-attributes');
        container.innerHTML = attributes.map(attr => `
            <div class="flex items-center justify-between py-1.5 border-b border-slate-200/60 last:border-0">
                <span class="text-slate-500 font-medium">${attr.label}</span>
                <span class="font-semibold text-navy-900 text-right">${attr.value}</span>
            </div>
        `).join('');

        document.getElementById('detail-panel').classList.add('open');
    }

    // Tutup Panel Detail
    document.getElementById('btn-close-detail').addEventListener('click', () => {
        document.getElementById('detail-panel').classList.remove('open');
        selectedKelurahanName = null;
        selectedLayer = null;
        kelurahanLayer.eachLayer(l => kelurahanLayer.resetStyle(l));
        document.querySelectorAll('.kelurahan-item').forEach(el => el.classList.remove('active'));
    });

    // Tombol "Zoom ke Kelurahan Ini"
    document.getElementById('btn-zoom-kelurahan').addEventListener('click', () => {
        if (selectedLayer) {
            map.flyToBounds(selectedLayer.getBounds(), { padding: [50, 50], duration: 0.7 });
        }
    });

    // Fitur Pencarian (leaflet-search) untuk 7 Kelurahan
    if (typeof L.Control.Search !== 'undefined') {
        const searchControl = new L.Control.Search({
            layer: kelurahanLayer,
            propertyName: 'kel_desa',
            marker: false,
            initial: false,
            collapsed: false,
            textPlaceholder: 'Cari kelurahan (mis. Grendeng)...',
            textErr: 'Kelurahan tidak ditemukan',
            moveToLocation: function (latlng, title, map) {
                const targetLayer = kelurahanLayersMap[title];
                if (targetLayer) {
                    selectKelurahan(title, targetLayer, true);
                }
            }
        });

        searchControl.on('search:locationfound', function (e) {
            const name = e.layer.feature.properties.kel_desa;
            selectKelurahan(name, e.layer, true);
        });

        map.addControl(searchControl);
    }

    // Isi Daftar Navigasi Kelurahan & Legenda
    const kelurahanListEl = document.getElementById('kelurahan-list');
    const legendItemsEl = document.getElementById('legend-kelurahan-items');
    const sortedNames = Object.keys(KELURAHAN_COLORS).sort();

    sortedNames.forEach(name => {
        const color = KELURAHAN_COLORS[name];

        // Item di Sidebar Kiri
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'kelurahan-item w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200/70 bg-white/70 hover:bg-white text-left transition-all cursor-pointer';
        btn.dataset.name = name;
        btn.innerHTML = `
            <div class="flex items-center gap-2.5 min-w-0">
                <span class="w-3 h-3 rounded-full shrink-0 shadow-sm" style="background-color: ${color};"></span>
                <span class="text-xs font-semibold text-navy-900 truncate">${name}</span>
            </div>
            <i class="fas fa-chevron-right text-[10px] text-slate-400"></i>
        `;
        btn.addEventListener('click', () => {
            const targetLayer = kelurahanLayersMap[name];
            if (targetLayer) {
                selectKelurahan(name, targetLayer, true);
            }
        });
        kelurahanListEl.appendChild(btn);

        // Item di Legenda Pojok Kanan Bawah
        const legendRow = document.createElement('div');
        legendRow.className = 'flex items-center gap-2 cursor-pointer hover:bg-white/60 px-1 py-0.5 rounded transition-colors';
        legendRow.innerHTML = `
            <span class="w-3.5 h-2.5 rounded-sm shrink-0 border border-black/10" style="background-color: ${color};"></span>
            <span class="text-[11px] font-medium text-slate-700">${name}</span>
        `;
        legendRow.addEventListener('click', () => {
            const targetLayer = kelurahanLayersMap[name];
            if (targetLayer) {
                selectKelurahan(name, targetLayer, true);
            }
        });
        legendItemsEl.appendChild(legendRow);
    });

    // Reset Peta ke tampilan awal Kecamatan
    document.getElementById('btn-reset-view').addEventListener('click', () => {
        if (kelurahanLayer.getBounds().isValid()) {
            map.flyToBounds(kelurahanLayer.getBounds(), { padding: [30, 30], duration: 0.8 });
        }
    });

    // Toggle Layer Kecamatan & Kelurahan
    document.getElementById('toggle-kecamatan').addEventListener('change', function (e) {
        if (e.target.checked) {
            map.addLayer(kecamatanLayer);
            kecamatanLayer.bringToFront();
        } else {
            map.removeLayer(kecamatanLayer);
        }
    });

    document.getElementById('toggle-kelurahan').addEventListener('change', function (e) {
        if (e.target.checked) {
            map.addLayer(kelurahanLayer);
            kecamatanLayer.bringToFront();
        } else {
            map.removeLayer(kelurahanLayer);
        }
    });

    // Ganti Basemap
    document.querySelectorAll('.basemap-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            const key = this.dataset.basemap;
            if (basemaps[key] && basemaps[key] !== currentBasemap) {
                map.removeLayer(currentBasemap);
                currentBasemap = basemaps[key];
                currentBasemap.addTo(map);
                currentBasemap.bringToBack();

                document.querySelectorAll('.basemap-btn').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
            }
        });
    });

    // Collapse / Expand Sidebar Kiri
    const leftSidebar = document.getElementById('left-sidebar');
    const btnOpenSidebar = document.getElementById('btn-open-sidebar');

    document.getElementById('btn-toggle-sidebar').addEventListener('click', () => {
        leftSidebar.classList.add('collapsed');
        document.body.classList.add('sidebar-collapsed');
        btnOpenSidebar.classList.remove('opacity-0', 'pointer-events-none');
    });

    btnOpenSidebar.addEventListener('click', () => {
        leftSidebar.classList.remove('collapsed');
        document.body.classList.remove('sidebar-collapsed');
        btnOpenSidebar.classList.add('opacity-0', 'pointer-events-none');
    });

    // Collapse / Expand Legenda
    const legendBody = document.getElementById('legend-body');
    const iconLegend = document.getElementById('icon-legend');
    document.getElementById('btn-toggle-legend').addEventListener('click', () => {
        legendBody.classList.toggle('hidden');
        iconLegend.classList.toggle('fa-chevron-down');
        iconLegend.classList.toggle('fa-chevron-up');
    });

    // Modal Profil Kecamatan
    const modalProfil = document.getElementById('modal-profil');
    document.getElementById('btn-profil').addEventListener('click', () => {
        modalProfil.classList.remove('hidden');
        modalProfil.classList.add('flex');
    });
    document.getElementById('btn-close-modal').addEventListener('click', () => {
        modalProfil.classList.add('hidden');
        modalProfil.classList.remove('flex');
    });
    modalProfil.addEventListener('click', (e) => {
        if (e.target === modalProfil) {
            modalProfil.classList.add('hidden');
            modalProfil.classList.remove('flex');
        }
    });

    // Mode Presentasi (Fullscreen + UI Minimalis)
    const btnPresentation = document.getElementById('btn-presentation');
    const iconPresentation = document.getElementById('icon-presentation');
    const textPresentation = document.getElementById('text-presentation');

    btnPresentation.addEventListener('click', () => {
        const isPresenting = document.body.classList.toggle('presentation-mode');

        if (isPresenting) {
            if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => {});
            }
            iconPresentation.classList.replace('fa-expand-alt', 'fa-compress-alt');
            textPresentation.textContent = 'Keluar Presentasi';
        } else {
            if (document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
            iconPresentation.classList.replace('fa-compress-alt', 'fa-expand-alt');
            textPresentation.textContent = 'Mode Presentasi';
        }

        setTimeout(() => map.invalidateSize(), 350);
    });
})();
