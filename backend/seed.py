from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app import Base, Property, engine


def seed():
    if engine.dialect.name != "sqlite":
        raise SystemExit("El seed de demostración solo se permite en SQLite local.")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        if session.scalar(select(Property.id).limit(1)):
            print("La base ya contiene propiedades; no se modificó.")
            return
        examples = [
            (
                "Luz, diseño y una nueva forma de vivir",
                "Pocitos, Montevideo",
                "Apartamento",
                245000,
                2,
                2,
                96,
                "photo-1600607687920-4e2a09cf159d",
            ),
            (
                "Tu refugio, cerca de todo",
                "Carrasco, Montevideo",
                "Casa",
                485000,
                3,
                3,
                240,
                "photo-1600047509807-ba8f99d2cdde",
            ),
            (
                "Una vista que cambia tus días",
                "Punta Carretas, Montevideo",
                "Apartamento",
                1650,
                2,
                2,
                88,
                "photo-1600210492486-724fe5c67fb0",
            ),
            (
                "Espacio para lo que viene",
                "Malvín, Montevideo",
                "Casa",
                320000,
                3,
                2,
                180,
                "photo-1600566753086-00f18fb6b3ea",
            ),
            (
                "Pequeños detalles, grandes momentos",
                "Cordón, Montevideo",
                "Apartamento",
                128000,
                1,
                1,
                52,
                "photo-1600607687939-ce8a6c25118c",
            ),
            (
                "La ciudad, a tu ritmo",
                "Parque Rodó, Montevideo",
                "Apartamento",
                950,
                1,
                1,
                60,
                "photo-1600573472591-ee6b68d14c68",
            ),
        ]
        for title, location, kind, price, beds, baths, area, photo in examples:
            session.add(
                Property(
                    title=title,
                    location=location,
                    kind=kind,
                    price=price,
                    bedrooms=beds,
                    bathrooms=baths,
                    area=area,
                    operation="Alquiler" if price < 2000 else "Venta",
                    currency="USD",
                    description="Propiedad ficticia de demostración. Ambientes luminosos, una distribución cómoda y terminaciones cuidadas. Una propuesta para disfrutar cada espacio y descubrir tu próximo hogar.",
                    image=f"https://images.unsplash.com/{photo}?auto=format&fit=crop&w=1100&q=80",
                    published=True,
                )
            )
        session.commit()
        print("6 propiedades de demostración creadas.")


if __name__ == "__main__":
    seed()
