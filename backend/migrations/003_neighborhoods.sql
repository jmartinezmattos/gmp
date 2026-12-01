CREATE TABLE neighborhoods (
    id VARCHAR(36) PRIMARY KEY,
    department VARCHAR(80) NOT NULL,
    city VARCHAR(80) NOT NULL,
    name VARCHAR(100) NOT NULL,
    CONSTRAINT uq_neighborhood_place UNIQUE (department, city, name)
);
ALTER TABLE properties ADD COLUMN "showDepartment" BOOLEAN;
ALTER TABLE properties ADD COLUMN "showCity" BOOLEAN;
ALTER TABLE properties ADD COLUMN "showNeighborhood" BOOLEAN;

INSERT INTO neighborhoods (id, department, city, name) VALUES
    ('49b32678-794b-537e-9c99-aa7a8326adba', 'Montevideo', 'Montevideo', 'Aguada'),
    ('966ecb08-7329-537a-9d93-3d48f26aa77a', 'Montevideo', 'Montevideo', 'Barrio Sur'),
    ('82bd5771-2d87-51a7-b1e6-59853133a2c0', 'Montevideo', 'Montevideo', 'Buceo'),
    ('7c0e8761-c03a-547d-91c4-69f57d09aa2d', 'Montevideo', 'Montevideo', 'Carrasco'),
    ('f439ea77-6b8e-547d-8bad-ecf8e67e9ff4', 'Montevideo', 'Montevideo', 'Carrasco Norte'),
    ('ad194966-b4e5-52e4-9713-40318778c83b', 'Montevideo', 'Montevideo', 'Centro'),
    ('c7bb2b51-3c45-5a43-aa0a-ec6c1ebcb3ab', 'Montevideo', 'Montevideo', 'Ciudad Vieja'),
    ('8b94a413-2d65-59f2-84f1-7a513b374c25', 'Montevideo', 'Montevideo', 'Cordón'),
    ('e99a8745-aa03-5285-8a59-88462a9abf11', 'Montevideo', 'Montevideo', 'La Blanqueada'),
    ('9e77751c-3c76-58c6-915b-a322925eee4e', 'Montevideo', 'Montevideo', 'Malvín'),
    ('0fad8854-3879-500b-9191-440364924100', 'Montevideo', 'Montevideo', 'Malvín Norte'),
    ('c5cc3924-b498-5be8-964f-331ce3e0910b', 'Montevideo', 'Montevideo', 'Palermo'),
    ('34e05872-d241-52ea-891e-dc4f14f53fd9', 'Montevideo', 'Montevideo', 'Parque Batlle'),
    ('597c9953-4b3a-5fb7-ac34-5c265dde4e4c', 'Montevideo', 'Montevideo', 'Parque Rodó'),
    ('77047e34-9adc-574a-a17a-6fd89ab7e4a1', 'Montevideo', 'Montevideo', 'Pocitos'),
    ('0be531e5-0a17-583a-aa3e-f62d073afe93', 'Montevideo', 'Montevideo', 'Prado'),
    ('c0ca9d9b-70f9-5378-8ad5-d13a4daa3300', 'Montevideo', 'Montevideo', 'Punta Carretas'),
    ('72a6c343-b0d3-5b5c-8c85-a1f75b2c3465', 'Montevideo', 'Montevideo', 'Punta Gorda'),
    ('ca640e3b-a775-5927-b5c2-2fe6020f2b9e', 'Montevideo', 'Montevideo', 'Tres Cruces'),
    ('5ff3d381-38e4-5a69-968c-c907c99928ac', 'Montevideo', 'Montevideo', 'Unión'),
    ('7c5b7306-fae7-5a2d-b5b3-b1f5a257b626', 'Canelones', 'La Paz', 'Centro');

INSERT INTO neighborhoods (id, department, city, name) VALUES ('d8123d24-d900-50f3-8a86-b3a4966b4369', 'Canelones', 'La Paz', 'Villamonte');
