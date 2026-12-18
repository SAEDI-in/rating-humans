"""Public bylines for Rating Humans comments."""
from alembic import op
import sqlalchemy as sa

revision = '0023'
down_revision = '0022'


def upgrade():
    op.add_column('human_ratings', sa.Column('author', sa.String(80)))


def downgrade():
    op.drop_column('human_ratings', 'author')
